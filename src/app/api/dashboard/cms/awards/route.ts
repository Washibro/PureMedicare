import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { cmsAwardSchema } from "@/lib/validation-step6";

export async function GET(req: Request) {
  const auth = await requirePermission("CMS_MANAGE", req);
  if (!auth.ok) return auth.response;
  const items = await prisma.award.findMany({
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
  const parsed = cmsAwardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const created = await prisma.award.create({
    data: {
      title: parsed.data.title,
      organization: parsed.data.organization,
      year: parsed.data.year || null,
      imageUrl: parsed.data.imageUrl || null,
      isPublished: parsed.data.isPublished,
      sortOrder: parsed.data.sortOrder,
    },
  });
  return NextResponse.json(created, { status: 201 });
}
