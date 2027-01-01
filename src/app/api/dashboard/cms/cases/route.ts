import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { cmsCaseSchema } from "@/lib/validation-step6";

export async function GET(req: Request) {
  const auth = await requirePermission("CMS_MANAGE", req);
  if (!auth.ok) return auth.response;
  const items = await prisma.beforeAfterCase.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;
  const auth = await requirePermission("CMS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = cmsCaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  const created = await prisma.beforeAfterCase.create({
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
  return NextResponse.json(created, { status: 201 });
}
