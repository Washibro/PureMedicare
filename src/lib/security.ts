import crypto from "crypto";
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "./prisma";

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

// Hash both operands to fixed 32-byte digests so timingSafeEqual never leaks length.
export function safeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash("sha256").update(a, "utf8").digest();
  const digestB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

type HeaderLike =
  | Headers
  | Record<string, string | string[] | undefined>
  | undefined;

function readHeader(headers: HeaderLike, name: string): string | undefined {
  if (!headers) return undefined;
  if (headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }
  const lower = name.toLowerCase();
  const raw = headers[lower] ?? headers[name];
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

export function getClientIp(headers: HeaderLike): string {
  const cfIp = readHeader(headers, "cf-connecting-ip");
  const forwarded = readHeader(headers, "x-forwarded-for")?.split(",")[0];
  const realIp = readHeader(headers, "x-real-ip");
  const candidate = (cfIp ?? forwarded ?? realIp ?? "").trim();
  if (!candidate || candidate.length > 64) return "unknown";
  return /^[0-9a-fA-F:.]+$/.test(candidate) ? candidate : "unknown";
}

export function getUserAgent(headers: HeaderLike): string | null {
  const ua = readHeader(headers, "user-agent")?.trim();
  if (!ua) return null;
  return ua.replace(/[\r\n\t]/g, " ").slice(0, 256);
}

export interface RateLimitDecision {
  allowed: boolean;
  attempts: number;
  remaining: number;
  retryAfterSeconds: number;
  justLocked: boolean;
  windowStart: Date;
  lockedUntil: Date | null;
}

export interface RateLimitInput {
  currentAttempts: number;
  currentWindowStart: Date | null;
  currentLockedUntil: Date | null;
  maxAttempts: number;
  windowMs: number;
  lockMs: number;
  now: Date;
}

export function evaluateRateLimitState(input: RateLimitInput): RateLimitDecision {
  const {
    currentAttempts,
    currentWindowStart,
    currentLockedUntil,
    maxAttempts,
    windowMs,
    lockMs,
    now,
  } = input;

  if (currentLockedUntil && currentLockedUntil.getTime() > now.getTime()) {
    return {
      allowed: false,
      attempts: currentAttempts,
      remaining: 0,
      retryAfterSeconds: Math.ceil((currentLockedUntil.getTime() - now.getTime()) / 1000),
      justLocked: false,
      windowStart: currentWindowStart ?? now,
      lockedUntil: currentLockedUntil,
    };
  }

  const windowExpired =
    !currentWindowStart || now.getTime() - currentWindowStart.getTime() >= windowMs;
  const nextAttempts = windowExpired ? 1 : currentAttempts + 1;
  const nextWindowStart = windowExpired ? now : currentWindowStart;

  if (nextAttempts > maxAttempts) {
    const lockedUntil = new Date(now.getTime() + lockMs);
    return {
      allowed: false,
      attempts: nextAttempts,
      remaining: 0,
      retryAfterSeconds: Math.ceil(lockMs / 1000),
      justLocked: true,
      windowStart: nextWindowStart,
      lockedUntil,
    };
  }

  return {
    allowed: true,
    attempts: nextAttempts,
    remaining: Math.max(0, maxAttempts - nextAttempts),
    retryAfterSeconds: 0,
    justLocked: false,
    windowStart: nextWindowStart,
    lockedUntil: null,
  };
}

export async function consumeRateLimit(params: {
  key: string;
  maxAttempts: number;
  windowMs: number;
  lockMs: number;
}): Promise<RateLimitDecision> {
  const now = new Date();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const existing = await tx.rateLimitBucket.findUnique({
          where: { key: params.key },
        });

        const decision = evaluateRateLimitState({
          currentAttempts: existing?.attempts ?? 0,
          currentWindowStart: existing?.windowStart ?? null,
          currentLockedUntil: existing?.lockedUntil ?? null,
          maxAttempts: params.maxAttempts,
          windowMs: params.windowMs,
          lockMs: params.lockMs,
          now,
        });

        if (!existing) {
          await tx.rateLimitBucket.create({
            data: {
              key: params.key,
              attempts: decision.attempts,
              windowStart: decision.windowStart,
              lockedUntil: decision.lockedUntil,
            },
          });
        } else if (decision.allowed || decision.justLocked) {
          await tx.rateLimitBucket.update({
            where: { key: params.key },
            data: {
              attempts: decision.attempts,
              windowStart: decision.windowStart,
              lockedUntil: decision.lockedUntil,
            },
          });
        }

        return decision;
      });
    } catch (err) {
      // Retry once if two simultaneous first requests raced to insert the same bucket key.
      const code = (err as { code?: string })?.code;
      if (attempt === 0 && code === "P2002") continue;
      throw err;
    }
  }
  throw new Error("Rate limit update failed after retry.");
}

export async function resetRateLimit(key: string): Promise<void> {
  await prisma.rateLimitBucket.deleteMany({ where: { key } });
}

export function sanitizeAuditDetails(details: string): string {
  return details
    .replace(/[\r\n\t]+/g, " ")
    .replace(/(password|secret|token|authorization)\s*[:=]\s*\S+/gi, "$1=[REDACTED]")
    .trim()
    .slice(0, 500);
}

export interface AuditLogEntry {
  userId?: string | null;
  actorRole?: Role | null;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function writeAuditLog(
  entry: AuditLogEntry,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? prisma;
  await client.auditLog.create({
    data: {
      userId: entry.userId ?? null,
      actorRole: entry.actorRole ?? null,
      action: entry.action.slice(0, 80),
      entityType: entry.entityType.slice(0, 80),
      entityId: entry.entityId.slice(0, 128),
      details: sanitizeAuditDetails(entry.details),
      ipAddress: entry.ipAddress?.slice(0, 64) ?? null,
      userAgent: entry.userAgent?.slice(0, 256) ?? null,
    },
  });
}
