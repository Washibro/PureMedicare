import { NextResponse } from "next/server";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import {
  InvalidUploadError,
  StorageNotConfiguredError,
  createPresignedUpload,
} from "@/lib/storage";
import { dashboardPresignSchema } from "@/lib/validation-dashboard";

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = dashboardPresignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid upload request" }, { status: 400 });
  }

  const isPrivate = parsed.data.folder === "progress-photos";
  const auth = await requirePermission(isPrivate ? "CLINICAL_WRITE" : "CMS_MANAGE", req);
  if (!auth.ok) return auth.response;

  try {
    const signed = await createPresignedUpload({
      bucket: isPrivate ? "private" : "public",
      folder: parsed.data.folder,
      contentType: parsed.data.contentType,
      sizeBytes: parsed.data.sizeBytes,
    });
    return NextResponse.json(signed);
  } catch (err) {
    if (err instanceof StorageNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof InvalidUploadError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to prepare upload" }, { status: 500 });
  }
}
