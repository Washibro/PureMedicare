import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generatePatientQrToken } from "@/lib/qr";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("QR_SCAN_AND_GENERATE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    select: { id: true, patientCode: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  const newToken = generatePatientQrToken();
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.patient.update({
      where: { id: existing.id },
      data: { qrToken: newToken, qrRotatedAt: now },
    });
    await writeAuditLog(
      {
        userId: auth.user.userId,
        actorRole: auth.user.role,
        action: "QR_TOKEN_ROTATED",
        entityType: "Patient",
        entityId: existing.id,
        details: `Revoked and reissued QR token for ${existing.patientCode}`,
        ipAddress: getClientIp(req.headers),
        userAgent: getUserAgent(req.headers),
      },
      tx,
    );
  });

  return NextResponse.json({ qrToken: newToken, qrRotatedAt: now.toISOString() });
}
