import assert from "node:assert/strict";
import crypto from "node:crypto";
import { STAFF_SESSION_MAX_AGE_SECONDS } from "../src/lib/constants";
import { getR2Config } from "../src/lib/env";
import { prisma } from "../src/lib/prisma";
import {
  buildPatientPortalUrl,
  generatePatientQrToken,
  isValidQrTokenFormat,
  renderQrPngBuffer,
  signQrGateCookie,
  verifyPhoneLast4,
  verifyQrGateCookie,
} from "../src/lib/qr";
import { hasPermission } from "../src/lib/rbac";
import {
  consumeRateLimit,
  evaluateRateLimitState,
  resetRateLimit,
  safeEqualString,
  sanitizeAuditDetails,
} from "../src/lib/security";
import {
  PRIVATE_FOLDERS,
  PUBLIC_FOLDERS,
  buildStorageKey,
  createPresignedPrivateGetUrl,
  createPresignedUpload,
  validateStorageKey,
} from "../src/lib/storage";

async function main() {
  // 1. Session timeout matches 8 hours
  assert.equal(STAFF_SESSION_MAX_AGE_SECONDS, 8 * 60 * 60);

  // 2. RBAC matrix checks
  assert.equal(hasPermission("DOCTOR", "FINANCE_VIEW"), true);
  assert.equal(hasPermission("RECEPTIONIST", "FINANCE_VIEW"), false);
  assert.equal(hasPermission("DOCTOR", "FINANCE_EXPORT"), true);
  assert.equal(hasPermission("RECEPTIONIST", "FINANCE_EXPORT"), false);
  assert.equal(hasPermission("DOCTOR", "EXPENSES_MANAGE"), true);
  assert.equal(hasPermission("RECEPTIONIST", "EXPENSES_MANAGE"), false);
  assert.equal(hasPermission("DOCTOR", "INVOICES_VOID_REFUND"), true);
  assert.equal(hasPermission("RECEPTIONIST", "INVOICES_VOID_REFUND"), false);
  assert.equal(hasPermission("DOCTOR", "CMS_MANAGE"), true);
  assert.equal(hasPermission("RECEPTIONIST", "CMS_MANAGE"), false);
  assert.equal(hasPermission("DOCTOR", "STAFF_AND_IMPORT_MANAGE"), true);
  assert.equal(hasPermission("RECEPTIONIST", "STAFF_AND_IMPORT_MANAGE"), false);
  assert.equal(hasPermission("DOCTOR", "CLINICAL_WRITE"), true);
  assert.equal(hasPermission("RECEPTIONIST", "CLINICAL_WRITE"), false);
  assert.equal(hasPermission("RECEPTIONIST", "CLINICAL_READ"), true);
  assert.equal(hasPermission("RECEPTIONIST", "INVOICES_CREATE_AND_PAY"), true);
  assert.equal(hasPermission("RECEPTIONIST", "QR_SCAN_AND_GENERATE"), true);
  // Hard-deleting paid invoices is never allowed for any role.
  assert.equal(hasPermission("DOCTOR", "INVOICES_HARD_DELETE"), false);
  assert.equal(hasPermission("RECEPTIONIST", "INVOICES_HARD_DELETE"), false);

  // 3. Security helpers
  assert.equal(safeEqualString("1234", "1234"), true);
  assert.equal(safeEqualString("1234", "1235"), false);
  assert.equal(safeEqualString("1234", "12345"), false);
  assert.equal(
    sanitizeAuditDetails("Failed login\npassword=supersecret token=abc123"),
    "Failed login password=[REDACTED] token=[REDACTED]",
  );

  // Pure rate-limit state machine: 5 allowed, 6th triggers lock
  const base = new Date("2027-01-01T12:00:00.000Z");
  let state = {
    attempts: 0,
    windowStart: null as Date | null,
    lockedUntil: null as Date | null,
  };
  for (let i = 1; i <= 5; i += 1) {
    const d = evaluateRateLimitState({
      currentAttempts: state.attempts,
      currentWindowStart: state.windowStart,
      currentLockedUntil: state.lockedUntil,
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
      lockMs: 15 * 60 * 1000,
      now: base,
    });
    assert.equal(d.allowed, true, `attempt ${i} should be allowed`);
    state = { attempts: d.attempts, windowStart: d.windowStart, lockedUntil: d.lockedUntil };
  }
  const locked = evaluateRateLimitState({
    currentAttempts: state.attempts,
    currentWindowStart: state.windowStart,
    currentLockedUntil: state.lockedUntil,
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    lockMs: 15 * 60 * 1000,
    now: base,
  });
  assert.equal(locked.allowed, false);
  assert.equal(locked.justLocked, true);
  assert.equal(locked.retryAfterSeconds, 900);

  // After lock expires, counter resets
  const afterLock = evaluateRateLimitState({
    currentAttempts: locked.attempts,
    currentWindowStart: locked.windowStart,
    currentLockedUntil: locked.lockedUntil,
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    lockMs: 15 * 60 * 1000,
    now: new Date(base.getTime() + 16 * 60 * 1000),
  });
  assert.equal(afterLock.allowed, true);
  assert.equal(afterLock.attempts, 1);

  // 4. DB-backed RateLimitBucket round-trip (cleaned up immediately)
  const testKey = `test:step2:${crypto.randomUUID()}`;
  try {
    const first = await consumeRateLimit({ key: testKey, maxAttempts: 2, windowMs: 60_000, lockMs: 60_000 });
    const second = await consumeRateLimit({ key: testKey, maxAttempts: 2, windowMs: 60_000, lockMs: 60_000 });
    const third = await consumeRateLimit({ key: testKey, maxAttempts: 2, windowMs: 60_000, lockMs: 60_000 });
    assert.equal(first.allowed, true);
    assert.equal(second.allowed, true);
    assert.equal(third.allowed, false);
    assert.equal(third.justLocked, true);
  } finally {
    await resetRateLimit(testKey);
  }

  // 5. Storage safety checks
  const pubKey = buildStorageKey({
    bucket: "public",
    folder: "gallery",
    contentType: "image/webp",
    sizeBytes: 250_000,
    now: base,
  });
  assert.equal(validateStorageKey(pubKey, PUBLIC_FOLDERS), true);
  assert.equal(validateStorageKey(pubKey, PRIVATE_FOLDERS), false);

  const privKey = buildStorageKey({
    bucket: "private",
    folder: "progress-photos",
    contentType: "image/jpeg",
    sizeBytes: 120_000,
    now: base,
  });
  assert.equal(validateStorageKey(privKey, PRIVATE_FOLDERS), true);
  assert.equal(validateStorageKey("../etc/passwd", PRIVATE_FOLDERS), false);
  assert.equal(validateStorageKey("progress-photos/2027/01/bad.svg", PRIVATE_FOLDERS), false);

  assert.throws(() =>
    buildStorageKey({ bucket: "public", folder: "gallery", contentType: "image/svg+xml", sizeBytes: 100 }),
  );
  assert.throws(() =>
    buildStorageKey({ bucket: "private", folder: "gallery", contentType: "image/webp", sizeBytes: 100 }),
  );
  assert.throws(() =>
    buildStorageKey({ bucket: "public", folder: "gallery", contentType: "image/webp", sizeBytes: 3 * 1024 * 1024 }),
  );
  await assert.rejects(() => createPresignedPrivateGetUrl(pubKey));

  // Without real R2 credentials, presign fails safely with 503 StorageNotConfiguredError
  if (!getR2Config()) {
    await assert.rejects(
      () => createPresignedUpload({ bucket: "private", folder: "progress-photos", contentType: "image/webp", sizeBytes: 1024 }),
      (err: unknown) => (err as { status?: number })?.status === 503,
    );
  }

  // 6. QR token, phone gate, HMAC cookie, and PNG output checks
  const seenTokens = new Set<string>();
  for (let i = 0; i < 100; i += 1) {
    const t = generatePatientQrToken();
    assert.equal(isValidQrTokenFormat(t), true);
    seenTokens.add(t);
  }
  assert.equal(seenTokens.size, 100);
  const tokenA = generatePatientQrToken();
  const tokenB = generatePatientQrToken();
  assert.match(buildPatientPortalUrl(tokenA), new RegExp(`/p/${tokenA}$`));

  assert.equal(verifyPhoneLast4("+880 1711-123456", "3456"), true);
  assert.equal(verifyPhoneLast4("+880 1711-123456", "3457"), false);
  assert.equal(verifyPhoneLast4("+880 1711-123456", "456"), false);
  assert.equal(verifyPhoneLast4("+880 1711-123456", "abcd"), false);

  const testSecret = crypto.randomBytes(32).toString("base64");
  const cookie = signQrGateCookie(tokenA, base.getTime(), testSecret);
  assert.equal(verifyQrGateCookie(cookie, tokenA, base.getTime() + 60_000, testSecret), true);
  assert.equal(verifyQrGateCookie(cookie, tokenB, base.getTime() + 60_000, testSecret), false);
  assert.equal(verifyQrGateCookie(`${cookie}x`, tokenA, base.getTime() + 60_000, testSecret), false);
  assert.equal(verifyQrGateCookie(cookie, tokenA, base.getTime() + 16 * 60_000, testSecret), false);

  const png = await renderQrPngBuffer(buildPatientPortalUrl(tokenA), 256);
  assert.equal(png.subarray(0, 4).toString("hex"), "89504e47"); // PNG magic bytes

  console.log("ALL STEP 2 CHECKS PASSED (RBAC, rate-limit + DB bucket, storage guards, QR + HMAC cookie + PNG).");
}

main()
  .catch((err) => {
    console.error("STEP 2 CHECK FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
