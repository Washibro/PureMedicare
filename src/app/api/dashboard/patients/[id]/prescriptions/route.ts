import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { createPrescriptionSchema } from "@/lib/validation-dashboard";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  // Strictly DOCTOR only (CLINICAL_WRITE).
  const auth = await requirePermission("CLINICAL_WRITE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const patient = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    select: { id: true, patientCode: true },
  });
  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createPrescriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const prescription = await prisma.prescription.create({
    data: {
      patientId: patient.id,
      diagnosis: parsed.data.diagnosis || null,
      advice: parsed.data.advice || null,
      medications: parsed.data.medications,
    },
  });

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "PRESCRIPTION_CREATED",
    entityType: "Prescription",
    entityId: prescription.id,
    details: `Issued prescription for ${patient.patientCode}`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json(prescription, { status: 201 });
}
