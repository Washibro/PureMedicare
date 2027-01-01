import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, hasPermission, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { updatePatientSchema } from "@/lib/validation-dashboard";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("PATIENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const patient = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    select: {
      id: true,
      patientCode: true,
      qrToken: true,
      qrRotatedAt: true,
      fullName: true,
      phone: true,
      email: true,
      age: true,
      gender: true,
      address: true,
      allergies: true,
      medicalHistory: true,
      hairLossStage: true,
      createdAt: true,
      packages: {
        orderBy: { createdAt: "desc" },
        include: { sessions: { orderBy: { sessionNumber: "desc" } } },
      },
      prescriptions: {
        orderBy: { createdAt: "desc" },
      },
      invoices: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          paidAmount: true,
          dueAmount: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });

  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }
  return NextResponse.json(patient);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("PATIENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updatePatientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const canWriteClinical = hasPermission(auth.user.role, "CLINICAL_WRITE");
  const touchingClinical =
    parsed.data.allergies !== undefined ||
    parsed.data.medicalHistory !== undefined ||
    parsed.data.hairLossStage !== undefined;

  if (touchingClinical && !canWriteClinical) {
    return NextResponse.json(
      { error: "Only the Doctor can modify clinical fields" },
      { status: 403 },
    );
  }

  const existing = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    select: { id: true, patientCode: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  const updated = await prisma.patient.update({
    where: { id },
    data: {
      ...(parsed.data.fullName !== undefined ? { fullName: parsed.data.fullName } : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.email !== undefined ? { email: parsed.data.email || null } : {}),
      ...(parsed.data.age !== undefined ? { age: parsed.data.age } : {}),
      ...(parsed.data.gender !== undefined ? { gender: parsed.data.gender } : {}),
      ...(parsed.data.address !== undefined ? { address: parsed.data.address || null } : {}),
      ...(canWriteClinical && parsed.data.allergies !== undefined
        ? { allergies: parsed.data.allergies || null }
        : {}),
      ...(canWriteClinical && parsed.data.medicalHistory !== undefined
        ? { medicalHistory: parsed.data.medicalHistory || null }
        : {}),
      ...(canWriteClinical && parsed.data.hairLossStage !== undefined
        ? { hairLossStage: parsed.data.hairLossStage || null }
        : {}),
    },
    select: {
      id: true,
      patientCode: true,
      fullName: true,
      phone: true,
      email: true,
      age: true,
      gender: true,
      address: true,
      allergies: true,
      medicalHistory: true,
      hairLossStage: true,
    },
  });

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "PATIENT_UPDATED",
    entityType: "Patient",
    entityId: existing.id,
    details: `Updated ${existing.patientCode}${touchingClinical ? " (including clinical fields)" : ""}`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json(updated);
}
