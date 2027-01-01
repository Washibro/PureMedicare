import { NextResponse } from "next/server";
import { STAGE_ESTIMATE_MAP } from "@/lib/clinic";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/rbac";
import { consumeRateLimit, getClientIp, sha256Hex } from "@/lib/security";
import { validateStorageKey } from "@/lib/storage";
import { assessmentSchema } from "@/lib/validation-public";

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const ip = getClientIp(req.headers);
  const limit = await consumeRateLimit({
    key: `assess:ip:${sha256Hex(ip)}`,
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
    lockMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many assessment submissions. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = assessmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  // Strictly validate every private R2 key belongs to the public assessment folder.
  for (const key of parsed.data.photoKeys) {
    if (!validateStorageKey(key, ["assessments"])) {
      return NextResponse.json({ error: "Invalid photo reference" }, { status: 400 });
    }
  }

  const estimatedGrafts = STAGE_ESTIMATE_MAP.get(parsed.data.selectedStage) ?? "Doctor review required";

  const lead = await prisma.scalpAssessmentLead.create({
    data: {
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      isNrb: parsed.data.isNrb,
      gender: parsed.data.gender,
      selectedStage: parsed.data.selectedStage,
      estimatedGrafts,
      photoKeys: parsed.data.photoKeys.length > 0 ? parsed.data.photoKeys : undefined,
      consentGiven: parsed.data.consentGiven,
      consentAt: parsed.data.consentGiven ? new Date() : null,
      notes: parsed.data.notes || null,
      status: "NEW",
    },
    select: {
      id: true,
      selectedStage: true,
      estimatedGrafts: true,
      isNrb: true,
    },
  });

  return NextResponse.json(
    {
      reference: lead.id.slice(0, 10).toUpperCase(),
      selectedStage: lead.selectedStage,
      estimatedGrafts: lead.estimatedGrafts,
      isNrb: lead.isNrb,
    },
    { status: 201 },
  );
}
