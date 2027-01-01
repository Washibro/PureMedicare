import { prisma } from "./prisma";

export async function getPublicServices() {
  return prisma.service.findMany({
    where: { isPublic: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      nameBn: true,
      slug: true,
      category: true,
      shortSummary: true,
      shortSummaryBn: true,
      description: true,
      descriptionBn: true,
      coverImage: true,
      durationMinutes: true,
      recoveryTime: true,
      basePrice: true,
      priceRangeLabel: true,
      faqs: true,
    },
  });
}

export async function getPublishedCases(limit?: number) {
  return prisma.beforeAfterCase.findMany({
    where: { isPublished: true, consentSigned: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: limit,
    select: {
      id: true,
      treatmentType: true,
      graftCount: true,
      patientLabel: true,
      hairLossStage: true,
      beforeImage: true,
      duringImage: true,
      afterImage: true,
      timelineLabel: true,
    },
  });
}

export async function getPublishedAwards(limit?: number) {
  return prisma.award.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: limit,
    select: {
      id: true,
      title: true,
      organization: true,
      year: true,
      imageUrl: true,
    },
  });
}

export async function getPublishedBlogPosts(page = 1, limit = 9) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(24, Math.max(1, Math.floor(limit)));
  const [items, total] = await Promise.all([
    prisma.blogPost.findMany({
      where: { isPublished: true },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
      select: {
        id: true,
        title: true,
        titleBn: true,
        slug: true,
        excerpt: true,
        excerptBn: true,
        coverImage: true,
        publishedAt: true,
      },
    }),
    prisma.blogPost.count({ where: { isPublished: true } }),
  ]);
  return { items, total, page: safePage, totalPages: Math.max(1, Math.ceil(total / safeLimit)) };
}
