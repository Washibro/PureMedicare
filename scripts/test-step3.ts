import assert from "node:assert/strict";
import { buildActiveSlotKey, parseDateOnlyUtc } from "../src/lib/clinic";
import { generatePrescriptionPdfBytes } from "../src/lib/pdf";
import { generatePatientQrToken } from "../src/lib/qr";
import { assessmentSchema, bookingSchema, qrUnlockSchema } from "../src/lib/validation-public";

async function main() {
  // 1. Date normalization & activeSlotKey
  const d = parseDateOnlyUtc("2027-02-15");
  assert.ok(d);
  assert.equal(d.toISOString(), "2027-02-15T00:00:00.000Z");
  assert.equal(parseDateOnlyUtc("2027-02-30"), null); // Invalid calendar date rejected
  assert.equal(buildActiveSlotKey("2027-02-15", "11:30 AM"), "2027-02-15|11:30 AM");

  // 2. Booking validation
  const validBooking = bookingSchema.safeParse({
    serviceSlug: "sapphire-fue-hair-transplant",
    appointmentDate: "2027-02-15",
    timeSlot: "11:30 AM",
    guestName: "Test Patient",
    guestPhone: "+8801711123456",
  });
  assert.equal(validBooking.success, true);

  const badSlot = bookingSchema.safeParse({
    serviceSlug: "sapphire-fue-hair-transplant",
    appointmentDate: "2027-02-15",
    timeSlot: "03:00 AM",
    guestName: "Test Patient",
    guestPhone: "+8801711123456",
  });
  assert.equal(badSlot.success, false);

  // 3. Assessment consent enforcement when photos are attached
  const missingConsent = assessmentSchema.safeParse({
    gender: "MALE",
    selectedStage: "Norwood III",
    fullName: "Test Lead",
    phone: "+8801711123456",
    photoKeys: ["assessments/2027/01/550e8400-e29b-41d4-a716-446655440000.webp"],
    consentGiven: false,
  });
  assert.equal(missingConsent.success, false);

  const okNoPhotos = assessmentSchema.safeParse({
    gender: "FEMALE",
    selectedStage: "Ludwig II",
    fullName: "Test Lead",
    phone: "+8801711123456",
    photoKeys: [],
    consentGiven: false,
  });
  assert.equal(okNoPhotos.success, true);

  // 4. QR unlock validation
  assert.equal(qrUnlockSchema.safeParse({ last4: "1234" }).success, true);
  assert.equal(qrUnlockSchema.safeParse({ last4: "12a4" }).success, false);
  assert.equal(qrUnlockSchema.safeParse({ last4: "123" }).success, false);

  // 5. English PDF prescription generation with embedded QR
  const pdf = await generatePrescriptionPdfBytes({
    patientName: "Sample Patient",
    patientCode: "PM-1001",
    qrToken: generatePatientQrToken(),
    prescriptionId: "rx_test_001",
    createdAt: new Date("2027-01-10T00:00:00.000Z"),
    diagnosis: "Androgenetic alopecia",
    advice: "Follow up in 4 weeks.",
    medications: [
      {
        name: "Minoxidil 5% Solution",
        dosage: "1 ml",
        frequency: "Twice daily",
        duration: "3 months",
        instructions: "Apply to dry scalp",
      },
    ],
  });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString("ascii"), "%PDF-");
  assert.ok(pdf.byteLength > 2000);

  console.log("ALL STEP 3 CHECKS PASSED (dates, booking/assessment/QR schemas, PDF+QR generation).");
}

main().catch((err) => {
  console.error("STEP 3 CHECK FAILED:", err);
  process.exit(1);
});
