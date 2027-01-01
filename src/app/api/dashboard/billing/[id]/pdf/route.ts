import { NextResponse } from "next/server";
import { generateInvoicePdfBytes } from "@/lib/pdf";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";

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
        select: { fullName: true, patientCode: true, qrToken: true },
      },
      payments: { orderBy: { paidAt: "asc" } },
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const rawItems = Array.isArray(invoice.items) ? invoice.items : [];
  const items = rawItems.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      description: String(r.description ?? "-"),
      qty: Number(r.qty ?? 1),
      unitPrice: Number(r.unitPrice ?? 0),
      total: Number(r.total ?? 0),
    };
  });

  const pdfBytes = await generateInvoicePdfBytes({
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    createdAt: invoice.createdAt,
    patientName: invoice.patient.fullName,
    patientCode: invoice.patient.patientCode,
    qrToken: invoice.patient.qrToken,
    items,
    subtotal: Number(invoice.subtotal),
    discount: Number(invoice.discount),
    totalAmount: Number(invoice.totalAmount),
    paidAmount: Number(invoice.paidAmount),
    dueAmount: Number(invoice.dueAmount),
    voidReason: invoice.voidReason,
    payments: invoice.payments.map((p) => ({
      amount: Number(p.amount),
      method: p.method,
      reference: p.reference,
      paidAt: p.paidAt,
    })),
  });

  const safeNumber = invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, "") || "invoice";
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeNumber}.pdf"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
