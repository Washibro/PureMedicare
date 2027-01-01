import { NextResponse } from "next/server";
import { computePaymentUpdate, toDecimalString, toMinor } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { recordPaymentSchema } from "@/lib/validation-billing";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("INVOICES_CREATE_AND_PAY", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = recordPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const paymentMinor = toMinor(parsed.data.amount);
  const ipAddress = getClientIp(req.headers);
  const userAgent = getUserAgent(req.headers);

  const result = await prisma.$transaction(async (tx) => {
    // Row-level lock prevents concurrent double-payment past dueAmount.
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE
    `;
    if (locked.length === 0) {
      return { error: "Invoice not found", status: 404 as const };
    }

    const invoice = await tx.invoice.findUnique({ where: { id } });
    if (!invoice) {
      return { error: "Invoice not found", status: 404 as const };
    }
    if (invoice.status === "VOID" || invoice.status === "REFUNDED") {
      return { error: "Cannot record payment on a voided or refunded invoice", status: 409 as const };
    }
    if (invoice.status === "PAID") {
      return { error: "Invoice is already fully paid", status: 409 as const };
    }

    let update;
    try {
      update = computePaymentUpdate({
        totalMinor: toMinor(Number(invoice.totalAmount)),
        currentPaidMinor: toMinor(Number(invoice.paidAmount)),
        paymentMinor,
      });
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : "Invalid payment amount",
        status: 409 as const,
      };
    }

    const payment = await tx.payment.create({
      data: {
        invoiceId: invoice.id,
        amount: toDecimalString(paymentMinor),
        method: parsed.data.method,
        reference: parsed.data.reference || null,
        receivedBy: auth.user.userId,
      },
    });

    const updatedInvoice = await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: toDecimalString(update.newPaidMinor),
        dueAmount: toDecimalString(update.newDueMinor),
        status: update.nextStatus,
      },
    });

    await writeAuditLog(
      {
        userId: auth.user.userId,
        actorRole: auth.user.role,
        action: "PAYMENT_RECORDED",
        entityType: "Invoice",
        entityId: invoice.id,
        details: `Recorded ${toDecimalString(paymentMinor)} (${parsed.data.method}) on ${invoice.invoiceNumber}; due=${toDecimalString(update.newDueMinor)}`,
        ipAddress,
        userAgent,
      },
      tx,
    );

    return { payment, updatedInvoice, status: 201 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    {
      paymentId: result.payment.id,
      status: result.updatedInvoice.status,
      paidAmount: result.updatedInvoice.paidAmount.toString(),
      dueAmount: result.updatedInvoice.dueAmount.toString(),
    },
    { status: 201 },
  );
}
