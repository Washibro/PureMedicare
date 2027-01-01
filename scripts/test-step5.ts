import assert from "node:assert/strict";
import {
  computeInvoiceTotals,
  computePaymentUpdate,
  resolveVoidOrRefundAction,
  toDecimalString,
  toMinor,
} from "../src/lib/billing";
import { generateInvoicePdfBytes } from "../src/lib/pdf";
import { generatePatientQrToken } from "../src/lib/qr";
import {
  createInvoiceSchema,
  recordPaymentSchema,
  voidRefundInvoiceSchema,
} from "../src/lib/validation-billing";

async function main() {
  // 1. Exact minor-unit arithmetic avoids float drift (0.1 + 0.2 === 0.30)
  const floatSafe = computeInvoiceTotals(
    [
      { description: "Item A", qty: 1, unitPrice: 0.1 },
      { description: "Item B", qty: 1, unitPrice: 0.2 },
    ],
    0,
  );
  assert.equal(floatSafe.subtotalMinor, 30);
  assert.equal(toDecimalString(floatSafe.totalMinor), "0.30");

  // 2. Discount bounds
  const discounted = computeInvoiceTotals(
    [{ description: "PRP Session", qty: 2, unitPrice: 4500 }],
    1000,
  );
  assert.equal(discounted.subtotalMinor, 900000);
  assert.equal(discounted.discountMinor, 100000);
  assert.equal(discounted.totalMinor, 800000);
  assert.throws(() =>
    computeInvoiceTotals([{ description: "PRP", qty: 1, unitPrice: 100 }], 101),
  );

  // 3. Installment status transitions and overpayment rejection
  const p1 = computePaymentUpdate({
    totalMinor: discounted.totalMinor,
    currentPaidMinor: 0,
    paymentMinor: toMinor(3000),
  });
  assert.equal(p1.nextStatus, "PARTIAL");
  assert.equal(p1.newDueMinor, 500000);

  const p2 = computePaymentUpdate({
    totalMinor: discounted.totalMinor,
    currentPaidMinor: p1.newPaidMinor,
    paymentMinor: toMinor(5000),
  });
  assert.equal(p2.nextStatus, "PAID");
  assert.equal(p2.newDueMinor, 0);

  assert.throws(() =>
    computePaymentUpdate({
      totalMinor: discounted.totalMinor,
      currentPaidMinor: p1.newPaidMinor,
      paymentMinor: toMinor(5000.01),
    }),
  );

  // 4. Void vs Refund accounting rules
  assert.deepEqual(
    resolveVoidOrRefundAction({ currentStatus: "UNPAID", paidMinor: 0, requestedAction: "VOID" }),
    { ok: true, nextStatus: "VOID" },
  );
  assert.equal(
    resolveVoidOrRefundAction({ currentStatus: "PARTIAL", paidMinor: 100, requestedAction: "VOID" }).ok,
    false,
  );
  assert.deepEqual(
    resolveVoidOrRefundAction({ currentStatus: "PAID", paidMinor: 800000, requestedAction: "REFUND" }),
    { ok: true, nextStatus: "REFUNDED" },
  );
  assert.equal(
    resolveVoidOrRefundAction({ currentStatus: "UNPAID", paidMinor: 0, requestedAction: "REFUND" }).ok,
    false,
  );
  assert.equal(
    resolveVoidOrRefundAction({ currentStatus: "VOID", paidMinor: 0, requestedAction: "VOID" }).ok,
    false,
  );

  // 5. Validation guards
  assert.equal(
    createInvoiceSchema.safeParse({ patientId: "pat_12345", items: [] }).success,
    false,
  );
  assert.equal(recordPaymentSchema.safeParse({ amount: 0, method: "CASH" }).success, false);
  assert.equal(
    voidRefundInvoiceSchema.safeParse({ action: "VOID", reason: "no" }).success,
    false,
  );

  // 6. English PDF Invoice + embedded patient QR
  const pdf = await generateInvoicePdfBytes({
    invoiceNumber: "INV-2027-0001",
    status: "PARTIAL",
    createdAt: new Date("2027-01-10T00:00:00.000Z"),
    patientName: "Sample Patient",
    patientCode: "PM-1001",
    qrToken: generatePatientQrToken(),
    items: [{ description: "PRP Session Package", qty: 2, unitPrice: 4500, total: 9000 }],
    subtotal: 9000,
    discount: 1000,
    totalAmount: 8000,
    paidAmount: 3000,
    dueAmount: 5000,
    payments: [{ amount: 3000, method: "CASH", paidAt: new Date("2027-01-10T00:00:00.000Z") }],
  });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString("ascii"), "%PDF-");
  assert.ok(pdf.byteLength > 2000);

  console.log("ALL STEP 5 CHECKS PASSED (minor-unit math, installments, void/refund rules, schemas, invoice PDF+QR).");
}

main().catch((err) => {
  console.error("STEP 5 CHECK FAILED:", err);
  process.exit(1);
});
