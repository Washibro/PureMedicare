import { NextResponse } from "next/server";
import type { LeadStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { parsePagination } from "@/lib/validation-dashboard";

const VALID_STATUSES = new Set<string>(["NEW", "CONTACTED", "CONVERTED", "ARCHIVED"]);

export async function GET(req: Request) {
  const auth = await requirePermission("LEADS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const { page, limit, skip, search } = parsePagination(url.searchParams);
  const statusParam = url.searchParams.get("status");

  const where = {
    ...(statusParam && VALID_STATUSES.has(statusParam)
      ? { status: statusParam as LeadStatus }
      : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" as const } },
            { phone: { contains: search } },
            { selectedStage: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.scalpAssessmentLead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.scalpAssessmentLead.count({ where }),
  ]);

  return NextResponse.json({
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}
