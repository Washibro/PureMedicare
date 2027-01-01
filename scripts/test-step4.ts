import assert from "node:assert/strict";
import { generatePatientIdCardPdfBytes } from "../src/lib/pdf";
import { generatePatientQrToken } from "../src/lib/qr";
import { extractQrTokenFromScan, isPatientCodeFormat } from "../src/lib/qr-parse";
import {
  createPrescriptionSchema,
  parsePagination,
  sanitizeCallbackUrl,
} from "../src/lib/validation-dashboard";

async function main() {
  // 1. Open-redirect guards on login callbackUrl
  assert.equal(sanitizeCallbackUrl("/dashboard/patients"), "/dashboard/patients");
  assert.equal(sanitizeCallbackUrl("https://evil.example/steal"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("//evil.example/steal"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("javascript:alert(1)"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("/\\evil.example"), "/dashboard");

  // 2. QR scan parsing rejects arbitrary URLs / XSS payloads
  const token = generatePatientQrToken();
  assert.equal(extractQrTokenFromScan(token), token);
  assert.equal(extractQrTokenFromScan(`https://puremedicare.com/p/${token}`), token);
  assert.equal(extractQrTokenFromScan(`/p/${token}`), token);
  assert.equal(extractQrTokenFromScan("javascript:alert(1)"), null);
  assert.equal(extractQrTokenFromScan("https://evil.example/steal"), null);
  assert.equal(isPatientCodeFormat("PM-1001"), true);
  assert.equal(isPatientCodeFormat("DROP TABLE"), false);

  // 3. Pagination bounds clamping
  const p = parsePagination(new URLSearchParams({ page: "-5", limit: "9999", search: "sohel" }));
  assert.equal(p.page, 1);
  assert.equal(p.limit, 100);
  assert.equal(p.skip, 0);
  assert.equal(p.search, "sohel");

  // 4. Prescription validation
  assert.equal(
    createPrescriptionSchema.safeParse({
      diagnosis: "Early thinning",
      medications: [],
    }).success,
    false,
  );
  assert.equal(
    createPrescriptionSchema.safeParse({
      diagnosis: "Early thinning",
      medications: [{ name: "Biotin", dosage: "10mg", frequency: "Once daily", duration: "1 month" }],
    }).success,
    true,
  );

  // 5. Printable English Patient ID Card PDF
  const pdf = await generatePatientIdCardPdfBytes({
    patientName: "Sample Patient",
    patientCode: "PM-1001",
    qrToken: token,
  });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString("ascii"), "%PDF-");
  assert.ok(pdf.byteLength > 2000);

  console.log("ALL STEP 4 CHECKS PASSED (callback sanitizer, QR parser, pagination, Rx schema, ID card PDF).");
}

main().catch((err) => {
  console.error("STEP 4 CHECK FAILED:", err);
  process.exit(1);
});
