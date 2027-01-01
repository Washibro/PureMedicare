import assert from "node:assert/strict";
import { buildSafeCsv, neutralizeSpreadsheetCell, parseSafeCsv } from "../src/lib/spreadsheet";
import {
  cmsCaseSchema,
  createExpenseSchema,
  createStaffSchema,
  monthParamSchema,
} from "../src/lib/validation-step6";

// 1. Formula injection neutralization (CWE-1236)
assert.equal(neutralizeSpreadsheetCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
assert.equal(neutralizeSpreadsheetCell("+1+1"), "'+1+1");
assert.equal(neutralizeSpreadsheetCell("-5"), "'-5");
assert.equal(neutralizeSpreadsheetCell("@SUM(A1)"), "'@SUM(A1)");
assert.equal(neutralizeSpreadsheetCell("\t=1"), "'\t=1");
assert.equal(neutralizeSpreadsheetCell("Safe text"), "Safe text");

const csv = buildSafeCsv(
  ["Name", "Note"],
  [["Alice", '=HYPERLINK("https://evil.example")']],
);
assert.ok(csv.includes("\"'=HYPERLINK"));

// 2. Safe CSV parser: BOM, quoted commas, prototype-pollution header guard
const parsed = parseSafeCsv('\uFEFFfullName,phone,address\n"Doe, Jane","+8801711123456","Mirpur 2, Dhaka"\n');
assert.equal(parsed.length, 1);
assert.equal(parsed[0]?.fullname, "Doe, Jane");
assert.equal(parsed[0]?.address, "Mirpur 2, Dhaka");
assert.throws(() => parseSafeCsv("__proto__,phone\npollute,12345678"));
assert.throws(() => parseSafeCsv("constructor,phone\npollute,12345678"));

// 3. Step 6 schema guards
assert.equal(monthParamSchema.safeParse("2027-01").success, true);
assert.equal(monthParamSchema.safeParse("2027-13").success, false);
assert.equal(createExpenseSchema.safeParse({ title: "Rent", category: "RENT", amount: 0 }).success, false);
assert.equal(
  cmsCaseSchema.safeParse({
    treatmentType: "FUE",
    timelineLabel: "After 6 Months",
    consentSigned: false,
    isPublished: true,
  }).success,
  false,
);
assert.equal(
  createStaffSchema.safeParse({
    name: "Staff",
    email: "staff@clinic.local",
    password: "short",
    role: "RECEPTIONIST",
  }).success,
  false,
);

console.log("ALL STEP 6 CHECKS PASSED (formula neutralization, safe CSV parser, CMS consent & staff password guards).");
