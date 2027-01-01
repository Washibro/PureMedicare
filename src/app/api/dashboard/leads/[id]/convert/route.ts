import { NextResponse } from "next/server";
import { createPatientRecord } from "@/lib/patient-code";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("PATIENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const result = await prisma.$transaction(async (tx) => {
    const lead = await tx.scalpAssessmentLead.findUnique({ where: { id } });
    if (!lead) return { error: "Lead not found", status: 404 as const };
    if (lead.status === "CONVERTED") {
      return { error: "Lead is already converted", status: 409 as const };
    }

    const patient = await createPatientRecord(
      {
        fullName: lead.fullName,
        phone: lead.phone,
        gender: lead.gender,
        hairLossStage: lead.selectedStage,
      },
      tx,
    );

    await tx.scalpAssessmentLead.update({
      where: { id: lead.id },
      data: { status: "CONVERTED" },
    });

    await writeAuditLog(
      {
        userId: auth.user.userId,
        actorRole: auth.user.role,
        action: "LEAD_CONVERTED",
        entityType: "Patient",
        entityId: patient.id,
        details: `Converted lead to patient ${patient.patientCode}`,
        ipAddress: getClientIp(req.headers),
        userAgent: getUserAgent(req.headers),
      },
      tx,
    );

    return { patientId: patient.id, patientCode: patient.patientCode, status: 201 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result, { status: 201 });
}
