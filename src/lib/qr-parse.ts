const TOKEN_PATTERN = /^[A-Za-z0-9_-]{24,64}$/;

// Accepts either a full clinic URL (/p/<token>), relative /p/<token>, or a raw token string.
// Never follows or returns external URLs.
export function extractQrTokenFromScan(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed.length > 512) return null;

  if (TOKEN_PATTERN.test(trimmed)) {
    return trimmed;
  }

  const relativeMatch = trimmed.match(/^\/p\/([A-Za-z0-9_-]{24,64})(?:[/?#].*)?$/);
  if (relativeMatch?.[1]) {
    return relativeMatch[1];
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const match = parsed.pathname.match(/^\/p\/([A-Za-z0-9_-]{24,64})\/?$/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function isPatientCodeFormat(value: string): boolean {
  return /^PM-\d{3,8}$/i.test(value.trim());
}
