import { NextResponse } from "next/server";
import { resolveVoidOrRefundAction, toMinor } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { voidRefundInvoiceSchema } from "@/lib/validation-billing";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  // Strictly DOCTOR only; RECEPTIONIST receives 403 + ROLE_DENIED audit log.
  const auth = await requirePermission("INVOICES_VOID_REFUND", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = voidRefundInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const ipAddress = getClientIp(req.headers);
  const userAgent = getUserAgent(req.headers);

  const result = await prisma.$transaction(async (tx) => {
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

    const decision = resolveVoidOrRefundAction({
      currentStatus: invoice.status,
      paidMinor: toMinor(Number(invoice.paidAmount)),
      requestedAction: parsed.data.action,
    });
    if (!decision.ok) {
      return { error: decision.error, status: 409 as const };
    }

    const now = new Date();
    const updated = await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        status: decision.nextStatus,
        dueAmount: "0.00",
        voidReason: parsed.data.reason,
        voidedById: auth.user.userId,
        voidedAt: now,
      },
    });

    await writeAuditLog(
      {
        userId: auth.user.userId,
        actorRole: auth.user.role,
        action: decision.nextStatus === "VOID" ? "INVOICE_VOIDED" : "INVOICE_REFUNDED",
        entityType: "Invoice",
        entityId: invoice.id,
        details: `${decision.nextStatus} ${invoice.invoiceNumber}: ${parsed.data.reason}`,
        ipAddress,
        userAgent,
      },
      tx,
    );

    return { updated, status: 200 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    id: result.updated.id,
    status: result.updated.status,
    voidReason: result.updated.voidReason,
    voidedAt: result.updated.voidedAt?.toISOString() ?? null,
  });
}
