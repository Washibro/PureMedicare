import { NextResponse } from "next/server";
import { parseDateOnlyUtc } from "@/lib/clinic";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { createPackageSchema } from "@/lib/validation-dashboard";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("PATIENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const exists = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    select: { id: true },
  });
  if (!exists) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createPackageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const pkg = await prisma.treatmentPackage.create({
    data: {
      patientId: id,
      packageName: parsed.data.packageName,
      totalSessions: parsed.data.totalSessions,
      nextDueDate: parsed.data.nextDueDate ? parseDateOnlyUtc(parsed.data.nextDueDate) : null,
      status: "ACTIVE",
    },
  });

  return NextResponse.json(pkg, { status: 201 });
}
