import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requirePermission } from "@/lib/rbac";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("INVOICES_CREATE_AND_PAY", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      patient: {
        select: { id: true, patientCode: true, fullName: true, phone: true },
      },
      payments: {
        orderBy: { paidAt: "asc" },
        include: {
          receivedByUser: { select: { name: true, role: true } },
        },
      },
      voidedByUser: { select: { name: true, role: true } },
      createdByUser: { select: { name: true, role: true } },
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const isDoctor = hasPermission(auth.user.role, "INVOICES_VOID_REFUND");
  const auditLogs = isDoctor
    ? await prisma.auditLog.findMany({
        where: { entityType: "Invoice", entityId: invoice.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          action: true,
          actorRole: true,
          details: true,
          createdAt: true,
        },
      })
    : [];

  return NextResponse.json({
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    items: invoice.items,
    subtotal: invoice.subtotal.toString(),
    discount: invoice.discount.toString(),
    totalAmount: invoice.totalAmount.toString(),
    paidAmount: invoice.paidAmount.toString(),
    dueAmount: invoice.dueAmount.toString(),
    voidReason: invoice.voidReason,
    voidedAt: invoice.voidedAt?.toISOString() ?? null,
    voidedByName: invoice.voidedByUser?.name ?? null,
    createdByName: invoice.createdByUser.name,
    createdAt: invoice.createdAt.toISOString(),
    patient: invoice.patient,
    payments: invoice.payments.map((p) => ({
      id: p.id,
      amount: p.amount.toString(),
      method: p.method,
      reference: p.reference,
      paidAt: p.paidAt.toISOString(),
      receivedByName: p.receivedByUser.name,
    })),
    auditLogs: auditLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}

// Never allow hard-deleting invoices.
export async function DELETE() {
  return NextResponse.json({ error: "Deleting invoices is not permitted" }, { status: 405 });
}
