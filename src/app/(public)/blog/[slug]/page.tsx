import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PhotoSkeleton } from "@/components/PhotoSkeleton";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function BlogDetailPage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const post = await prisma.blogPost.findFirst({
    where: { slug, isPublished: true },
  });
  if (!post) notFound();

  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-10 md:py-16 lg:px-8">
      <Link
        href="/blog"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-navy"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        All articles
      </Link>

      <header className="space-y-3">
        {post.publishedAt ? (
          <span className="clinical-tag">{post.publishedAt.toISOString().slice(0, 10)}</span>
        ) : null}
        <h1 className="text-3xl font-semibold leading-tight text-navy">{post.title}</h1>
        {post.titleBn ? (
          <p className="font-bn text-lg text-ink-secondary">{post.titleBn}</p>
        ) : null}
      </header>

      {post.coverImage ? (
        <img
          src={post.coverImage}
          alt={post.title}
          className="aspect-[16/9] w-full rounded-[var(--panel-radius)] border border-line object-cover"
        />
      ) : (
        <PhotoSkeleton
          icon="article"
          label="Article cover photo slot"
          aspect="aspect-[16/9]"
          className="rounded-[var(--panel-radius)]"
        />
      )}

      <div className="space-y-4 whitespace-pre-line text-base leading-relaxed text-ink">
        {post.content}
      </div>

      {post.contentBn ? (
        <div className="space-y-4 border-t border-line pt-6 font-bn whitespace-pre-line text-base leading-relaxed text-ink-secondary">
          {post.contentBn}
        </div>
      ) : null}
    </article>
  );
}
