// Edge-safe shared security constants (do not import prisma or Node crypto here).
export const STAFF_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60; // 8 hours
export const STAFF_SESSION_UPDATE_AGE_SECONDS = 60 * 60; // 1 hour

export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_IP_MAX_ATTEMPTS = 10;
export const LOGIN_IP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export const QR_GATE_COOKIE_NAME = "pm_qr_gate";
export const QR_GATE_COOKIE_MAX_AGE_SECONDS = 15 * 60; // 15 minutes
export const QR_GATE_MAX_ATTEMPTS_PER_IP = 5;
export const QR_GATE_IP_WINDOW_MS = 30 * 60 * 1000; // 30 minutes
export const QR_GATE_MAX_ATTEMPTS_PER_TOKEN = 15;
export const QR_GATE_TOKEN_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Secure-next-auth.session-token"
    : "next-auth.session-token";
