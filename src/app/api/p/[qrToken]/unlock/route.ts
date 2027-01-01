import { NextResponse } from "next/server";
import { QR_GATE_COOKIE_MAX_AGE_SECONDS, QR_GATE_COOKIE_NAME } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import {
  clearQrGateAttempts,
  consumeQrGateAttempt,
  isValidQrTokenFormat,
  signQrGateCookie,
  verifyPhoneLast4,
} from "@/lib/qr";
import { assertSameOrigin } from "@/lib/rbac";
import { getClientIp, getUserAgent } from "@/lib/security";
import { qrUnlockSchema } from "@/lib/validation-public";

export async function POST(
  req: Request,
  context: { params: Promise<{ qrToken: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const { qrToken } = await context.params;
  if (!isValidQrTokenFormat(qrToken)) {
    return NextResponse.json({ error: "Record not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = qrUnlockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter the last 4 digits of your registered phone number" },
      { status: 400 },
    );
  }

  const ipAddress = getClientIp(req.headers);
  const userAgent = getUserAgent(req.headers);
  const gate = await consumeQrGateAttempt({ qrToken, ipAddress, userAgent });
  if (!gate.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. This record is temporarily locked." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfterSeconds) } },
    );
  }

  const patient = await prisma.patient.findUnique({
    where: { qrToken },
    select: { phone: true, isArchived: true },
  });

  if (!patient || patient.isArchived || !verifyPhoneLast4(patient.phone, parsed.data.last4)) {
    return NextResponse.json(
      { error: "Verification failed. Check the last 4 digits and try again." },
      { status: 401 },
    );
  }

  await clearQrGateAttempts(gate.ipKey, gate.tokenKey);

  const cookieValue = signQrGateCookie(qrToken);
  const res = NextResponse.json({ unlocked: true });
  res.cookies.set({
    name: QR_GATE_COOKIE_NAME,
    value: cookieValue,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/p",
    maxAge: QR_GATE_COOKIE_MAX_AGE_SECONDS,
  });
  return res;
}
