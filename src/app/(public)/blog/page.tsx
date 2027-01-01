import Link from "next/link";
import { PhotoSkeleton } from "@/components/PhotoSkeleton";
import { getPublishedBlogPosts } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Blog",
};

export default async function BlogPage(context: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await context.searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const data = await getPublishedBlogPosts(page, 9);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 md:py-16 lg:px-8">
      <div className="space-y-2">
        <span className="clinical-tag">Patient education</span>
        <h1 className="text-3xl font-semibold text-navy md:text-4xl">Hair-care blog</h1>
        <p className="max-w-[54ch] text-base text-ink-secondary">
          Bilingual guidance covering hair loss stages, consultation prep, and scalp therapy recovery.
        </p>
      </div>

      {data.items.length === 0 ? (
        <div className="rounded-[var(--card-radius)] border border-dashed border-skeleton-line bg-cream p-8 text-center">
          <p className="text-sm font-medium text-navy">No published articles yet</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Draft educational posts remain hidden until approved and published from the dashboard CMS.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data.items.map((post) => (
            <Link
              key={post.id}
              href={`/blog/${post.slug}`}
              className="flex flex-col rounded-[var(--card-radius)] border border-line bg-cream p-4 transition-colors hover:border-line-strong"
            >
              {post.coverImage ? (
                <img
                  src={post.coverImage}
                  alt={post.title}
                  loading="lazy"
                  className="aspect-[16/10] w-full rounded-[0.5rem] border border-line object-cover"
                />
              ) : (
                <PhotoSkeleton icon="article" label="Article cover slot" aspect="aspect-[16/10]" />
              )}
              <h2 className="mt-4 text-base font-medium text-navy">{post.title}</h2>
              {post.titleBn ? <p className="mt-1 font-bn text-xs text-ink-muted">{post.titleBn}</p> : null}
              <p className="mt-2 line-clamp-3 text-sm text-ink-secondary">{post.excerpt}</p>
            </Link>
          ))}
        </div>
      )}

      {data.totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3">
          {data.page > 1 ? (
            <Link
              href={`/blog?page=${data.page - 1}`}
              className="touch-btn inline-flex items-center rounded-[var(--btn-radius)] border border-line-strong px-4 text-sm font-medium text-navy hover:bg-cream"
            >
              Previous
            </Link>
          ) : null}
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            Page {data.page} of {data.totalPages}
          </span>
          {data.page < data.totalPages ? (
            <Link
              href={`/blog?page=${data.page + 1}`}
              className="touch-btn inline-flex items-center rounded-[var(--btn-radius)] border border-line-strong px-4 text-sm font-medium text-navy hover:bg-cream"
            >
              Next
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
