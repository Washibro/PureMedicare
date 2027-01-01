import type { InvoiceStatus, Prisma } from "@prisma/client";

export interface LineItemInput {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface ComputedLineItem {
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
}

// Integer minor-unit (poisha/cents) arithmetic prevents floating-point drift in medical billing.
export function toMinor(amount: number): number {
  return Math.round(amount * 100);
}

export function fromMinor(minor: number): number {
  return minor / 100;
}

export function toDecimalString(minor: number): string {
  return (minor / 100).toFixed(2);
}

export function computeInvoiceTotals(items: LineItemInput[], discount: number): {
  items: ComputedLineItem[];
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
} {
  let subtotalMinor = 0;
  const normalizedItems: ComputedLineItem[] = items.map((item) => {
    const unitMinor = toMinor(item.unitPrice);
    const lineMinor = unitMinor * item.qty;
    subtotalMinor += lineMinor;
    return {
      description: item.description.trim(),
      qty: item.qty,
      unitPrice: fromMinor(unitMinor),
      total: fromMinor(lineMinor),
    };
  });

  const discountMinor = toMinor(discount);
  if (discountMinor < 0) {
    throw new Error("Discount cannot be negative.");
  }
  if (discountMinor > subtotalMinor) {
    throw new Error("Discount cannot exceed subtotal.");
  }

  return {
    items: normalizedItems,
    subtotalMinor,
    discountMinor,
    totalMinor: subtotalMinor - discountMinor,
  };
}

export function computePaymentUpdate(params: {
  totalMinor: number;
  currentPaidMinor: number;
  paymentMinor: number;
}): {
  newPaidMinor: number;
  newDueMinor: number;
  nextStatus: InvoiceStatus;
} {
  if (params.paymentMinor <= 0) {
    throw new Error("Payment amount must be positive.");
  }
  const currentDueMinor = params.totalMinor - params.currentPaidMinor;
  if (params.paymentMinor > currentDueMinor) {
    throw new Error("Payment exceeds remaining due balance.");
  }
  const newPaidMinor = params.currentPaidMinor + params.paymentMinor;
  const newDueMinor = params.totalMinor - newPaidMinor;
  const nextStatus: InvoiceStatus =
    newDueMinor === 0 ? "PAID" : newPaidMinor > 0 ? "PARTIAL" : "UNPAID";
  return { newPaidMinor, newDueMinor, nextStatus };
}

export function resolveVoidOrRefundAction(params: {
  currentStatus: InvoiceStatus;
  paidMinor: number;
  requestedAction: "VOID" | "REFUND";
}): { ok: true; nextStatus: "VOID" | "REFUNDED" } | { ok: false; error: string } {
  if (params.currentStatus === "VOID" || params.currentStatus === "REFUNDED") {
    return { ok: false, error: "Invoice is already voided or refunded." };
  }
  if (params.requestedAction === "VOID") {
    if (params.paidMinor > 0) {
      return {
        ok: false,
        error: "Collected payments exist on this invoice; use REFUND instead of VOID.",
      };
    }
    return { ok: true, nextStatus: "VOID" };
  }
  if (params.paidMinor <= 0) {
    return {
      ok: false,
      error: "No payments have been collected; use VOID instead of REFUND.",
    };
  }
  return { ok: true, nextStatus: "REFUNDED" };
}

export async function allocateNextInvoiceNumber(
  tx: Prisma.TransactionClient,
  year = new Date().getUTCFullYear(),
): Promise<string> {
  const prefix = `INV-${year}-`;
  const latest = await tx.invoice.findFirst({
    where: { invoiceNumber: { startsWith: prefix } },
    orderBy: { invoiceNumber: "desc" },
    select: { invoiceNumber: true },
  });
  let seq = 1;
  if (latest) {
    const raw = latest.invoiceNumber.slice(prefix.length);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 1) {
      seq = parsed + 1;
    }
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}
