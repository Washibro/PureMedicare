import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { extractQrTokenFromScan, isPatientCodeFormat } from "@/lib/qr-parse";
import { requirePermission } from "@/lib/rbac";

export async function GET(req: Request) {
  const auth = await requirePermission("QR_SCAN_AND_GENERATE", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  if (!query || query.length > 512) {
    return NextResponse.json({ error: "Enter a patient QR code or ID" }, { status: 400 });
  }

  const qrToken = extractQrTokenFromScan(query);
  let patient: { id: string; patientCode: string; fullName: string } | null = null;

  if (qrToken) {
    patient = await prisma.patient.findFirst({
      where: { qrToken, isArchived: false },
      select: { id: true, patientCode: true, fullName: true },
    });
  } else if (isPatientCodeFormat(query)) {
    patient = await prisma.patient.findFirst({
      where: { patientCode: query.toUpperCase(), isArchived: false },
      select: { id: true, patientCode: true, fullName: true },
    });
  } else {
    return NextResponse.json({ error: "Invalid QR token or patient code format" }, { status: 400 });
  }

  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  return NextResponse.json(patient);
}
