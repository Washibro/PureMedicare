import { NextResponse } from "next/server";
import type { InvoiceStatus, Prisma } from "@prisma/client";
import {
  allocateNextInvoiceNumber,
  computeInvoiceTotals,
  computePaymentUpdate,
  toDecimalString,
  toMinor,
} from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { createInvoiceSchema } from "@/lib/validation-billing";
import { parsePagination } from "@/lib/validation-dashboard";

const VALID_STATUSES = new Set<string>(["UNPAID", "PARTIAL", "PAID", "VOID", "REFUNDED"]);

export async function GET(req: Request) {
  const auth = await requirePermission("INVOICES_CREATE_AND_PAY", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const { page, limit, skip, search } = parsePagination(url.searchParams);
  const statusParam = url.searchParams.get("status");

  const where = {
    ...(statusParam && VALID_STATUSES.has(statusParam)
      ? { status: statusParam as InvoiceStatus }
      : {}),
    ...(search
      ? {
          OR: [
            { invoiceNumber: { contains: search, mode: "insensitive" as const } },
            { patient: { fullName: { contains: search, mode: "insensitive" as const } } },
            { patient: { patientCode: { contains: search, mode: "insensitive" as const } } },
            { patient: { phone: { contains: search } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        invoiceNumber: true,
        subtotal: true,
        discount: true,
        totalAmount: true,
        paidAmount: true,
        dueAmount: true,
        status: true,
        createdAt: true,
        patient: {
          select: { id: true, patientCode: true, fullName: true, phone: true },
        },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  return NextResponse.json({
    items: items.map((inv) => ({
      ...inv,
      subtotal: inv.subtotal.toString(),
      discount: inv.discount.toString(),
      totalAmount: inv.totalAmount.toString(),
      paidAmount: inv.paidAmount.toString(),
      dueAmount: inv.dueAmount.toString(),
      createdAt: inv.createdAt.toISOString(),
    })),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("INVOICES_CREATE_AND_PAY", req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  let computed;
  try {
    computed = computeInvoiceTotals(parsed.data.items, parsed.data.discount);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid invoice math" },
      { status: 400 },
    );
  }

  const initialPayMinor = parsed.data.initialPayment ? toMinor(parsed.data.initialPayment.amount) : 0;
  let payUpdate = {
    newPaidMinor: 0,
    newDueMinor: computed.totalMinor,
    nextStatus: (computed.totalMinor === 0 ? "PAID" : "UNPAID") as InvoiceStatus,
  };

  if (initialPayMinor > 0) {
    try {
      payUpdate = computePaymentUpdate({
        totalMinor: computed.totalMinor,
        currentPaidMinor: 0,
        paymentMinor: initialPayMinor,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid initial payment" },
        { status: 400 },
      );
    }
  }

  const ipAddress = getClientIp(req.headers);
  const userAgent = getUserAgent(req.headers);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const patient = await tx.patient.findFirst({
          where: { id: parsed.data.patientId, isArchived: false },
          select: { id: true, patientCode: true },
        });
        if (!patient) {
          return { error: "Patient not found", status: 404 as const };
        }

        const invoiceNumber = await allocateNextInvoiceNumber(tx);
        const invoice = await tx.invoice.create({
          data: {
            invoiceNumber,
            patientId: patient.id,
            items: computed.items as unknown as Prisma.InputJsonValue,
            subtotal: toDecimalString(computed.subtotalMinor),
            discount: toDecimalString(computed.discountMinor),
            totalAmount: toDecimalString(computed.totalMinor),
            paidAmount: toDecimalString(payUpdate.newPaidMinor),
            dueAmount: toDecimalString(payUpdate.newDueMinor),
            status: payUpdate.nextStatus,
            createdById: auth.user.userId,
          },
        });

        if (initialPayMinor > 0 && parsed.data.initialPayment) {
          await tx.payment.create({
            data: {
              invoiceId: invoice.id,
              amount: toDecimalString(initialPayMinor),
              method: parsed.data.initialPayment.method,
              reference: parsed.data.initialPayment.reference || null,
              receivedBy: auth.user.userId,
            },
          });
        }

        await writeAuditLog(
          {
            userId: auth.user.userId,
            actorRole: auth.user.role,
            action: "INVOICE_CREATED",
            entityType: "Invoice",
            entityId: invoice.id,
            details: `Created ${invoiceNumber} for ${patient.patientCode} total=${toDecimalString(computed.totalMinor)} paid=${toDecimalString(payUpdate.newPaidMinor)}`,
            ipAddress,
            userAgent,
          },
          tx,
        );

        return { invoice, status: 201 as const };
      });

      if ("error" in created) {
        return NextResponse.json({ error: created.error }, { status: created.status });
      }
      return NextResponse.json(
        {
          id: created.invoice.id,
          invoiceNumber: created.invoice.invoiceNumber,
          status: created.invoice.status,
          totalAmount: created.invoice.totalAmount.toString(),
          paidAmount: created.invoice.paidAmount.toString(),
          dueAmount: created.invoice.dueAmount.toString(),
        },
        { status: 201 },
      );
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "P2002" && attempt < 4) continue;
      console.error("Invoice creation error:", code ?? "unknown");
      return NextResponse.json({ error: "Unable to create invoice" }, { status: 500 });
    }
  }

  return NextResponse.json({ error: "Could not allocate invoice number" }, { status: 500 });
}

// Hard-deleting invoices is strictly forbidden for all roles.
export async function DELETE() {
  return NextResponse.json({ error: "Deleting invoices is not permitted" }, { status: 405 });
}
