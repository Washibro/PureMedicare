import { NextResponse } from "next/server";
import { createPatientRecord } from "@/lib/patient-code";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, hasPermission, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { createPatientSchema, parsePagination } from "@/lib/validation-dashboard";

export async function GET(req: Request) {
  const auth = await requirePermission("PATIENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const { page, limit, skip, search } = parsePagination(url.searchParams);

  const where = {
    isArchived: false,
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" as const } },
            { phone: { contains: search } },
            { patientCode: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        patientCode: true,
        fullName: true,
        phone: true,
        age: true,
        gender: true,
        hairLossStage: true,
        createdAt: true,
      },
    }),
    prisma.patient.count({ where }),
  ]);

  return NextResponse.json({
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("PATIENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createPatientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const canWriteClinical = hasPermission(auth.user.role, "CLINICAL_WRITE");
  const patient = await createPatientRecord({
    fullName: parsed.data.fullName,
    phone: parsed.data.phone,
    email: parsed.data.email || null,
    age: parsed.data.age ?? null,
    gender: parsed.data.gender ?? null,
    address: parsed.data.address || null,
    allergies: canWriteClinical ? parsed.data.allergies || null : null,
    medicalHistory: canWriteClinical ? parsed.data.medicalHistory || null : null,
    hairLossStage: canWriteClinical ? parsed.data.hairLossStage || null : null,
  });

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "PATIENT_CREATED",
    entityType: "Patient",
    entityId: patient.id,
    details: `Registered patient ${patient.patientCode}`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json(
    {
      id: patient.id,
      patientCode: patient.patientCode,
      fullName: patient.fullName,
    },
    { status: 201 },
  );
}
