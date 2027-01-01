import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { cmsBlogSchema } from "@/lib/validation-step6";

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
  const parsed = cmsBlogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const updated = await prisma.blogPost.update({
    where: { id },
    data: {
      title: parsed.data.title,
      titleBn: parsed.data.titleBn || null,
      slug: parsed.data.slug,
      excerpt: parsed.data.excerpt,
      excerptBn: parsed.data.excerptBn || null,
      content: parsed.data.content,
      contentBn: parsed.data.contentBn || null,
      coverImage: parsed.data.coverImage || null,
      isPublished: parsed.data.isPublished,
      publishedAt: parsed.data.isPublished ? existing.publishedAt ?? new Date() : null,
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
  await prisma.blogPost.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
