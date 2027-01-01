import { HomeView } from "@/components/HomeView";
import {
  getPublicServices,
  getPublishedAwards,
  getPublishedBlogPosts,
  getPublishedCases,
} from "@/lib/public-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [services, cases, awards, blogPage] = await Promise.all([
    getPublicServices(),
    getPublishedCases(6),
    getPublishedAwards(3),
    getPublishedBlogPosts(1, 3),
  ]);

  return (
    <HomeView
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        nameBn: s.nameBn,
        slug: s.slug,
        category: s.category,
        shortSummary: s.shortSummary,
        shortSummaryBn: s.shortSummaryBn,
        coverImage: s.coverImage,
        priceRangeLabel: s.priceRangeLabel,
      }))}
      cases={cases}
      awards={awards}
      posts={blogPage.items.map((p) => ({
        id: p.id,
        title: p.title,
        titleBn: p.titleBn,
        slug: p.slug,
        excerpt: p.excerpt,
        excerptBn: p.excerptBn,
        coverImage: p.coverImage,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
      }))}
    />
  );
}
