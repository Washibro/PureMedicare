import crypto from "crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getR2Config } from "./env";

export class StorageNotConfiguredError extends Error {
  readonly status = 503;
  constructor() {
    super("Object storage is not configured yet.");
    this.name = "StorageNotConfiguredError";
  }
}

export class InvalidUploadError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = "InvalidUploadError";
  }
}

export const PUBLIC_FOLDERS = ["gallery", "awards", "blog", "services"] as const;
export const PRIVATE_FOLDERS = ["progress-photos", "assessments"] as const;

export type PublicFolder = (typeof PUBLIC_FOLDERS)[number];
export type PrivateFolder = (typeof PRIVATE_FOLDERS)[number];
export type StorageBucketKind = "public" | "private";

export const ALLOWED_IMAGE_MIME_TYPES: Readonly<Record<string, string>> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB ceiling after client WebP compression
export const PRESIGN_PUT_EXPIRES_SECONDS = 300; // 5 minutes
export const PRESIGN_GET_EXPIRES_SECONDS = 900; // 15 minutes

let cachedClient: S3Client | null = null;
let cachedEndpoint: string | null = null;

function getClient() {
  const config = getR2Config();
  if (!config) {
    throw new StorageNotConfiguredError();
  }
  if (!cachedClient || cachedEndpoint !== config.endpoint) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: false,
    });
    cachedEndpoint = config.endpoint;
  }
  return { client: cachedClient, config };
}

export function validateStorageKey(
  storageKey: string,
  allowedFolders: readonly string[],
): boolean {
  if (!storageKey || storageKey.length > 200) return false;
  if (
    storageKey.startsWith("/") ||
    storageKey.includes("..") ||
    storageKey.includes("\\") ||
    storageKey.includes("\0")
  ) {
    return false;
  }
  const parts = storageKey.split("/");
  if (parts.length !== 4) return false;
  const [folder, year, month, filename] = parts;
  if (!folder || !year || !month || !filename) return false;
  if (!allowedFolders.includes(folder)) return false;
  if (!/^\d{4}$/.test(year) || !/^(0[1-9]|1[0-2])$/.test(month)) return false;
  return /^[0-9a-f-]{36}\.(webp|jpg|png)$/.test(filename);
}

export function buildStorageKey(params: {
  bucket: StorageBucketKind;
  folder: PublicFolder | PrivateFolder;
  contentType: string;
  sizeBytes: number;
  now?: Date;
}): string {
  const allowedFolders: readonly string[] =
    params.bucket === "public" ? PUBLIC_FOLDERS : PRIVATE_FOLDERS;
  if (!allowedFolders.includes(params.folder)) {
    throw new InvalidUploadError("Invalid upload folder for target bucket.");
  }

  const ext = ALLOWED_IMAGE_MIME_TYPES[params.contentType];
  if (!ext) {
    throw new InvalidUploadError("Only WebP, JPEG, and PNG images are allowed.");
  }

  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0 || params.sizeBytes > MAX_UPLOAD_BYTES) {
    throw new InvalidUploadError(`File size must be between 1 byte and ${MAX_UPLOAD_BYTES} bytes.`);
  }

  const now = params.now ?? new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${params.folder}/${year}/${month}/${crypto.randomUUID()}.${ext}`;
}

export async function createPresignedUpload(params: {
  bucket: StorageBucketKind;
  folder: PublicFolder | PrivateFolder;
  contentType: string;
  sizeBytes: number;
}): Promise<{
  uploadUrl: string;
  storageKey: string;
  publicUrl: string | null;
  expiresIn: number;
}> {
  const storageKey = buildStorageKey(params);
  const { client, config } = getClient();
  const bucketName =
    params.bucket === "public" ? config.publicBucket : config.privateBucket;

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: storageKey,
    ContentType: params.contentType,
    ContentLength: params.sizeBytes,
    CacheControl: params.bucket === "public" ? "public, max-age=31536000, immutable" : "private, no-store",
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_PUT_EXPIRES_SECONDS,
  });

  return {
    uploadUrl,
    storageKey,
    publicUrl: params.bucket === "public" ? `${config.publicCdnUrl}/${storageKey}` : null,
    expiresIn: PRESIGN_PUT_EXPIRES_SECONDS,
  };
}

export async function createPresignedPrivateGetUrl(storageKey: string): Promise<string> {
  if (!validateStorageKey(storageKey, PRIVATE_FOLDERS)) {
    throw new InvalidUploadError("Invalid private EMR storage key.");
  }
  const { client, config } = getClient();
  const command = new GetObjectCommand({
    Bucket: config.privateBucket,
    Key: storageKey,
    ResponseCacheControl: "private, no-store",
  });
  return getSignedUrl(client, command, {
    expiresIn: PRESIGN_GET_EXPIRES_SECONDS,
  });
}

export async function deleteStorageObject(
  bucket: StorageBucketKind,
  storageKey: string,
): Promise<void> {
  const allowedFolders = bucket === "public" ? PUBLIC_FOLDERS : PRIVATE_FOLDERS;
  if (!validateStorageKey(storageKey, allowedFolders)) {
    throw new InvalidUploadError("Invalid storage key.");
  }
  const { client, config } = getClient();
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket === "public" ? config.publicBucket : config.privateBucket,
      Key: storageKey,
    }),
  );
}
