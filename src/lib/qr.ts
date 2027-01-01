import crypto from "crypto";
import QRCode from "qrcode";
import {
  QR_GATE_COOKIE_MAX_AGE_SECONDS,
  QR_GATE_IP_WINDOW_MS,
  QR_GATE_MAX_ATTEMPTS_PER_IP,
  QR_GATE_MAX_ATTEMPTS_PER_TOKEN,
  QR_GATE_TOKEN_WINDOW_MS,
} from "./constants";
import { getAppUrl, getQrGateSecret } from "./env";
import {
  consumeRateLimit,
  resetRateLimit,
  safeEqualString,
  sha256Hex,
  writeAuditLog,
} from "./security";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{24,64}$/;

// 192 bits of cryptographically random entropy, URL-safe base64 (32 chars).
export function generatePatientQrToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function isValidQrTokenFormat(qrToken: string): boolean {
  return TOKEN_PATTERN.test(qrToken);
}

export function buildPatientPortalUrl(qrToken: string): string {
  if (!isValidQrTokenFormat(qrToken)) {
    throw new Error("Invalid QR token format.");
  }
  return `${getAppUrl()}/p/${qrToken}`;
}

export async function renderQrDataUrl(content: string, width = 320): Promise<string> {
  return QRCode.toDataURL(content, {
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#13294b",
      light: "#ffffff",
    },
  });
}

export async function renderQrPngBuffer(content: string, width = 512): Promise<Buffer> {
  return QRCode.toBuffer(content, {
    type: "png",
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#13294b",
      light: "#ffffff",
    },
  });
}

export function extractLast4Digits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return null;
  return digits.slice(-4);
}

export function verifyPhoneLast4(storedPhone: string, inputLast4: string): boolean {
  const trimmed = inputLast4.trim();
  if (!/^\d{4}$/.test(trimmed)) return false;
  const expected = extractLast4Digits(storedPhone);
  if (!expected) return false;
  return safeEqualString(expected, trimmed);
}

function hmacSign(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("base64url");
}

// Binds the 15-minute unlock cookie to the hashed qrToken so unlocking one card cannot unlock another,
// and rotating a patient's qrToken invalidates old cookies immediately.
export function signQrGateCookie(qrToken: string, nowMs = Date.now(), secretOverride?: string): string {
  if (!isValidQrTokenFormat(qrToken)) {
    throw new Error("Invalid QR token format.");
  }
  const secret = secretOverride ?? getQrGateSecret();
  const tokenHashPrefix = sha256Hex(qrToken).slice(0, 16);
  const expUnix = Math.floor(nowMs / 1000) + QR_GATE_COOKIE_MAX_AGE_SECONDS;
  const payload = `${tokenHashPrefix}.${expUnix}`;
  const sig = hmacSign(payload, secret);
  return `${payload}.${sig}`;
}

export function verifyQrGateCookie(
  cookieValue: string | undefined,
  qrToken: string,
  nowMs = Date.now(),
  secretOverride?: string,
): boolean {
  if (!cookieValue || !isValidQrTokenFormat(qrToken)) return false;
  const parts = cookieValue.split(".");
  if (parts.length !== 3) return false;

  const [tokenHashPrefix, expRaw, providedSig] = parts;
  if (!tokenHashPrefix || !expRaw || !providedSig) return false;
  if (!/^\d+$/.test(expRaw)) return false;

  const expUnix = Number(expRaw);
  const nowUnix = Math.floor(nowMs / 1000);
  if (!Number.isSafeInteger(expUnix) || expUnix <= nowUnix) return false;

  const expectedPrefix = sha256Hex(qrToken).slice(0, 16);
  if (!safeEqualString(expectedPrefix, tokenHashPrefix)) return false;

  const secret = secretOverride ?? getQrGateSecret();
  const expectedSig = hmacSign(`${tokenHashPrefix}.${expRaw}`, secret);
  return safeEqualString(expectedSig, providedSig);
}

export async function consumeQrGateAttempt(params: {
  qrToken: string;
  ipAddress: string;
  userAgent?: string | null;
}): Promise<{ allowed: boolean; retryAfterSeconds: number; ipKey: string; tokenKey: string }> {
  const tokenHash = sha256Hex(params.qrToken);
  const ipHash = sha256Hex(params.ipAddress);
  const ipKey = `qr:ip:${tokenHash.slice(0, 24)}:${ipHash.slice(0, 24)}`;
  const tokenKey = `qr:tok:${tokenHash.slice(0, 32)}`;

  const [ipDecision, tokenDecision] = await Promise.all([
    consumeRateLimit({
      key: ipKey,
      maxAttempts: QR_GATE_MAX_ATTEMPTS_PER_IP,
      windowMs: QR_GATE_IP_WINDOW_MS,
      lockMs: QR_GATE_IP_WINDOW_MS,
    }),
    consumeRateLimit({
      key: tokenKey,
      maxAttempts: QR_GATE_MAX_ATTEMPTS_PER_TOKEN,
      windowMs: QR_GATE_TOKEN_WINDOW_MS,
      lockMs: QR_GATE_TOKEN_WINDOW_MS,
    }),
  ]);

  if (!ipDecision.allowed || !tokenDecision.allowed) {
    if (ipDecision.justLocked || tokenDecision.justLocked) {
      await writeAuditLog({
        action: "QR_GATE_LOCKED",
        entityType: "QrPortal",
        entityId: tokenHash.slice(0, 16),
        details: tokenDecision.justLocked
          ? "Patient QR gate locked globally for 60 minutes after repeated failed checks"
          : "Patient QR gate locked for 30 minutes for client IP after repeated failed checks",
        ipAddress: params.ipAddress,
        userAgent: params.userAgent ?? null,
      }).catch(() => {});
    }

    return {
      allowed: false,
      retryAfterSeconds: Math.max(ipDecision.retryAfterSeconds, tokenDecision.retryAfterSeconds),
      ipKey,
      tokenKey,
    };
  }

  return { allowed: true, retryAfterSeconds: 0, ipKey, tokenKey };
}

export async function clearQrGateAttempts(ipKey: string, tokenKey: string): Promise<void> {
  await Promise.all([resetRateLimit(ipKey), resetRateLimit(tokenKey)]);
}
