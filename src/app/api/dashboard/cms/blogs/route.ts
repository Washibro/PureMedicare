import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { cmsBlogSchema } from "@/lib/validation-step6";

export async function GET(req: Request) {
  const auth = await requirePermission("CMS_MANAGE", req);
  if (!auth.ok) return auth.response;
  const items = await prisma.blogPost.findMany({
    orderBy: [{ createdAt: "desc" }],
  });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;
  const auth = await requirePermission("CMS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = cmsBlogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  try {
    const created = await prisma.blogPost.create({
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
        publishedAt: parsed.data.isPublished ? new Date() : null,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Slug already exists" }, { status: 409 });
    }
    throw err;
  }
}
