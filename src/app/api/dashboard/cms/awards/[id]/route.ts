import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { cmsAwardSchema } from "@/lib/validation-step6";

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
  const parsed = cmsAwardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const updated = await prisma.award.update({
    where: { id },
    data: {
      title: parsed.data.title,
      organization: parsed.data.organization,
      year: parsed.data.year || null,
      imageUrl: parsed.data.imageUrl || null,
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
  await prisma.award.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
