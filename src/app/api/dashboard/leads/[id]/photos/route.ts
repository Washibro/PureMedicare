import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { StorageNotConfiguredError, createPresignedPrivateGetUrl } from "@/lib/storage";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("LEADS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const lead = await prisma.scalpAssessmentLead.findUnique({
    where: { id },
    select: { id: true, photoKeys: true },
  });
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const keys = Array.isArray(lead.photoKeys)
    ? lead.photoKeys.filter((k): k is string => typeof k === "string")
    : [];

  if (keys.length === 0) {
    return NextResponse.json({ urls: [], storageConfigured: true });
  }

  let storageConfigured = true;
  const urls: string[] = [];
  for (const key of keys) {
    try {
      urls.push(await createPresignedPrivateGetUrl(key));
    } catch (err) {
      if (err instanceof StorageNotConfiguredError) {
        storageConfigured = false;
        break;
      }
    }
  }

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "LEAD_PHOTO_VIEWED",
    entityType: "ScalpAssessmentLead",
    entityId: id,
    details: `Viewed signed URLs for ${urls.length} assessment photo(s)`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json({ urls, storageConfigured });
}
