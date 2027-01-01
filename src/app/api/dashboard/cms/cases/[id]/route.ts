import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { cmsCaseSchema } from "@/lib/validation-step6";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;
  const auth = await requirePermission("CMS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = cmsCaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  const updated = await prisma.beforeAfterCase.update({
    where: { id },
    data: {
      treatmentType: parsed.data.treatmentType,
      graftCount: parsed.data.graftCount || null,
      patientLabel: parsed.data.patientLabel || null,
      hairLossStage: parsed.data.hairLossStage || null,
      beforeImage: parsed.data.beforeImage || null,
      duringImage: parsed.data.duringImage || null,
      afterImage: parsed.data.afterImage || null,
      timelineLabel: parsed.data.timelineLabel,
      consentSigned: parsed.data.consentSigned,
      isPublished: parsed.data.isPublished,
      sortOrder: parsed.data.sortOrder,
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;
  const auth = await requirePermission("CMS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await prisma.beforeAfterCase.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
