import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { createPatientRecord } from "@/lib/patient-code";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { parseSafeCsv } from "@/lib/spreadsheet";
import { importPatientRowSchema } from "@/lib/validation-step6";

const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_IMPORT_ROWS = 2000;

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function mapPatientRow(raw: Record<string, string>) {
  const byNorm = new Map<string, string>();
  for (const [k, v] of Object.entries(raw)) {
    byNorm.set(normalizeHeader(k), v);
  }
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const val = byNorm.get(normalizeHeader(k));
      if (val !== undefined && val !== "") return val;
    }
    return undefined;
  };

  const genderRaw = pick("gender")?.toUpperCase();
  const gender =
    genderRaw === "MALE" || genderRaw === "FEMALE" || genderRaw === "OTHER"
      ? genderRaw
      : genderRaw === "M"
        ? "MALE"
        : genderRaw === "F"
          ? "FEMALE"
          : undefined;

  return {
    fullName: pick("fullname", "name", "patientname") ?? "",
    phone: pick("phone", "mobile", "contact") ?? "",
    email: pick("email") ?? "",
    age: pick("age") ?? null,
    gender: gender ?? null,
    address: pick("address", "area") ?? "",
    hairLossStage: pick("hairlossstage", "stage") ?? "",
  };
}

async function parseUploadedFile(file: File): Promise<Record<string, string>[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = await file.text();
    return parseSafeCsv(text, MAX_IMPORT_ROWS);
  }

  if (lower.endsWith(".xlsx")) {
    const buf = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buf);
    const sheet = workbook.worksheets[0];
    if (!sheet) return [];

    const headers: string[] = [];
    const records: Record<string, string>[] = [];
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber > MAX_IMPORT_ROWS + 1) {
        throw new Error(`Excel sheet exceeds maximum of ${MAX_IMPORT_ROWS} rows.`);
      }
      const values = row.values as unknown[];
      if (rowNumber === 1) {
        for (let i = 1; i < values.length; i += 1) {
          headers[i] = String(values[i] ?? "").trim();
        }
        return;
      }
      const rec: Record<string, string> = Object.create(null);
      for (let i = 1; i < headers.length; i += 1) {
        const key = headers[i];
        if (!key || key === "__proto__" || key === "constructor" || key === "prototype") continue;
        const cellVal = values[i];
        rec[key] = cellVal === null || cellVal === undefined ? "" : String(cellVal).trim();
      }
      if (Object.values(rec).some((v) => v !== "")) {
        records.push(rec);
      }
    });
    return records;
  }

  throw new Error("Only .csv and .xlsx files are supported.");
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  // Strictly DOCTOR only.
  const auth = await requirePermission("STAFF_AND_IMPORT_MANAGE", req);
  if (!auth.ok) return auth.response;

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart form upload" }, { status: 400 });
  }

  const file = formData.get("file");
  const dryRun = formData.get("preview") === "true";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Upload a CSV or Excel (.xlsx) file" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_IMPORT_BYTES) {
    return NextResponse.json({ error: "File must be under 2 MB" }, { status: 400 });
  }

  let rawRows: Record<string, string>[];
  try {
    rawRows = await parseUploadedFile(file);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not parse file" },
      { status: 400 },
    );
  }

  if (rawRows.length === 0) {
    return NextResponse.json({ error: "No data rows found" }, { status: 400 });
  }

  const validRows: ReturnType<typeof importPatientRowSchema.parse>[] = [];
  const errors: { row: number; message: string }[] = [];

  for (let i = 0; i < rawRows.length; i += 1) {
    const mapped = mapPatientRow(rawRows[i]!);
    const parsed = importPatientRowSchema.safeParse(mapped);
    if (!parsed.success) {
      errors.push({
        row: i + 2,
        message: parsed.error.issues[0]?.message ?? "Invalid row data",
      });
    } else {
      validRows.push(parsed.data);
    }
  }

  if (dryRun) {
    return NextResponse.json({
      preview: true,
      totalRows: rawRows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      errors: errors.slice(0, 25),
      sample: validRows.slice(0, 5),
    });
  }

  const existingPhones = new Set(
    (
      await prisma.patient.findMany({
        where: { isArchived: false },
        select: { phone: true },
      })
    ).map((p) => p.phone.replace(/\D/g, "")),
  );

  let imported = 0;
  let skippedDuplicates = 0;

  for (const row of validRows) {
    const digits = row.phone.replace(/\D/g, "");
    if (existingPhones.has(digits)) {
      skippedDuplicates += 1;
      continue;
    }
    await createPatientRecord({
      fullName: row.fullName,
      phone: row.phone,
      email: row.email || null,
      age: row.age ?? null,
      gender: row.gender ?? null,
      address: row.address || null,
      hairLossStage: row.hairLossStage || null,
    });
    existingPhones.add(digits);
    imported += 1;
  }

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "DATA_IMPORTED",
    entityType: "PatientImport",
    entityId: file.name.slice(0, 80),
    details: `Imported ${imported} patient(s), skipped ${skippedDuplicates} duplicate(s), ${errors.length} invalid row(s)`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json({
    imported,
    skippedDuplicates,
    errorCount: errors.length,
    errors: errors.slice(0, 25),
  });
}
