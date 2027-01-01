import { z } from "zod";

const isProd = process.env.NODE_ENV === "production";

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  return (
    value.includes("REPLACE_WITH") ||
    value.includes("<ACCOUNT_ID>") ||
    value.includes("<id>")
  );
}

const secretSchema = z
  .string()
  .min(32, "Secret must be at least 32 characters long")
  .refine((v) => !isPlaceholder(v), "Secret still contains a placeholder value");

const urlSchema = z.string().url();

export function getAuthSecret(): string {
  return secretSchema.parse(process.env.NEXTAUTH_SECRET);
}

export function getQrGateSecret(): string {
  const qrSecret = secretSchema.parse(process.env.QR_GATE_HMAC_SECRET);
  if (isProd && qrSecret === process.env.NEXTAUTH_SECRET) {
    throw new Error("QR_GATE_HMAC_SECRET must be distinct from NEXTAUTH_SECRET in production.");
  }
  return qrSecret;
}

export function getAppUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const parsed = urlSchema.parse(raw);
  return parsed.replace(/\/+$/, "");
}

export interface R2Config {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBucket: string;
  publicCdnUrl: string;
  privateBucket: string;
}

export function getR2Config(): R2Config | null {
  const endpoint = process.env.R2_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const publicBucket = process.env.R2_PUBLIC_BUCKET;
  const publicCdnUrl = process.env.R2_PUBLIC_CDN_URL;
  const privateBucket = process.env.R2_PRIVATE_BUCKET;

  if (
    isPlaceholder(endpoint) ||
    isPlaceholder(accessKeyId) ||
    isPlaceholder(secretAccessKey) ||
    !publicBucket ||
    isPlaceholder(publicCdnUrl) ||
    !privateBucket
  ) {
    return null;
  }

  return {
    endpoint: urlSchema.parse(endpoint).replace(/\/+$/, ""),
    accessKeyId: accessKeyId!,
    secretAccessKey: secretAccessKey!,
    publicBucket,
    publicCdnUrl: urlSchema.parse(publicCdnUrl).replace(/\/+$/, ""),
    privateBucket,
  };
}
