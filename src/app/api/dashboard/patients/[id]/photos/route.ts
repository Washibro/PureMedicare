import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import {
  StorageNotConfiguredError,
  createPresignedPrivateGetUrl,
  validateStorageKey,
} from "@/lib/storage";
import { createProgressPhotoSchema } from "@/lib/validation-dashboard";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("CLINICAL_READ", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const photos = await prisma.progressPhoto.findMany({
    where: { patientId: id },
    orderBy: { takenAt: "asc" },
    select: {
      id: true,
      imageKey: true,
      stageLabel: true,
      takenAt: true,
      notes: true,
    },
  });

  if (photos.length === 0) {
    return NextResponse.json({ items: [], storageConfigured: true });
  }

  let storageConfigured = true;
  const items = await Promise.all(
    photos.map(async (photo) => {
      try {
        const signedUrl = await createPresignedPrivateGetUrl(photo.imageKey);
        return { ...photo, signedUrl };
      } catch (err) {
        if (err instanceof StorageNotConfiguredError) {
          storageConfigured = false;
        }
        return { ...photo, signedUrl: null };
      }
    }),
  );

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "PRIVATE_PHOTO_VIEWED",
    entityType: "Patient",
    entityId: id,
    details: `Generated signed URLs for ${photos.length} progress photo(s)`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json({ items, storageConfigured });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("CLINICAL_WRITE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const exists = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    select: { id: true },
  });
  if (!exists) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createProgressPhotoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  if (!validateStorageKey(parsed.data.imageKey, ["progress-photos"])) {
    return NextResponse.json({ error: "Invalid private progress photo key" }, { status: 400 });
  }

  const photo = await prisma.progressPhoto.create({
    data: {
      patientId: id,
      imageKey: parsed.data.imageKey,
      stageLabel: parsed.data.stageLabel,
      notes: parsed.data.notes || null,
    },
  });

  return NextResponse.json(photo, { status: 201 });
}
