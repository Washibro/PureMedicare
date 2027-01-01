import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/rbac";
import { consumeRateLimit, getClientIp, sha256Hex } from "@/lib/security";
import {
  InvalidUploadError,
  StorageNotConfiguredError,
  createPresignedUpload,
} from "@/lib/storage";
import { assessmentPresignSchema } from "@/lib/validation-public";

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const ip = getClientIp(req.headers);
  const limit = await consumeRateLimit({
    key: `assess-upload:ip:${sha256Hex(ip)}`,
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000,
    lockMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Upload limit reached. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = assessmentPresignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Only WebP, JPEG, or PNG images up to 2 MB are allowed." },
      { status: 400 },
    );
  }

  try {
    const signed = await createPresignedUpload({
      bucket: "private",
      folder: "assessments",
      contentType: parsed.data.contentType,
      sizeBytes: parsed.data.sizeBytes,
    });
    return NextResponse.json({
      uploadUrl: signed.uploadUrl,
      storageKey: signed.storageKey,
      expiresIn: signed.expiresIn,
    });
  } catch (err) {
    if (err instanceof StorageNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof InvalidUploadError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Assessment presign error");
    return NextResponse.json({ error: "Unable to prepare upload" }, { status: 500 });
  }
}
