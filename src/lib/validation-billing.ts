import { z } from "zod";

const moneyAmount = z
  .coerce
  .number()
  .finite()
  .min(0, "Amount cannot be negative")
  .max(50_000_000, "Amount exceeds allowed limit")
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
    message: "Use at most 2 decimal places",
  });

export const invoiceLineItemSchema = z.object({
  description: z.string().trim().min(1, "Enter description").max(160),
  qty: z.coerce.number().int().min(1).max(10_000),
  unitPrice: moneyAmount,
});

export const paymentMethodSchema = z.enum([
  "CASH",
  "CARD",
  "MOBILE_BANKING",
  "BANK_TRANSFER",
]);

export const createInvoiceSchema = z.object({
  patientId: z.string().trim().min(5).max(64),
  items: z.array(invoiceLineItemSchema).min(1, "Add at least one line item").max(50),
  discount: moneyAmount.default(0),
  initialPayment: z
    .object({
      amount: moneyAmount,
      method: paymentMethodSchema.default("CASH"),
      reference: z.string().trim().max(120).optional().or(z.literal("")),
    })
    .optional(),
});

export const recordPaymentSchema = z.object({
  amount: moneyAmount.refine((v) => v > 0, "Payment must be greater than zero"),
  method: paymentMethodSchema.default("CASH"),
  reference: z.string().trim().max(120).optional().or(z.literal("")),
});

export const voidRefundInvoiceSchema = z.object({
  action: z.enum(["VOID", "REFUND"]),
  reason: z.string().trim().min(5, "Provide a reason (minimum 5 characters)").max(500),
});
