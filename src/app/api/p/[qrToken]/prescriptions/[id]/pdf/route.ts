import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { QR_GATE_COOKIE_NAME } from "@/lib/constants";
import { generatePrescriptionPdfBytes, type PrescriptionMedication } from "@/lib/pdf";
import { prisma } from "@/lib/prisma";
import { isValidQrTokenFormat, verifyQrGateCookie } from "@/lib/qr";
import { requireAuth } from "@/lib/rbac";

export async function GET(
  _req: Request,
  context: { params: Promise<{ qrToken: string; id: string }> },
) {
  const { qrToken, id } = await context.params;
  if (!isValidQrTokenFormat(qrToken) || !id || id.length > 64) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Allow either an active logged-in staff member OR a patient holding a valid 15-min unlock cookie.
  const staffAuth = await requireAuth();
  if (!staffAuth.ok) {
    const cookieStore = await cookies();
    const gateCookie = cookieStore.get(QR_GATE_COOKIE_NAME)?.value;
    if (!verifyQrGateCookie(gateCookie, qrToken)) {
      return NextResponse.json({ error: "Verification required" }, { status: 401 });
    }
  }

  const patient = await prisma.patient.findUnique({
    where: { qrToken },
    select: {
      id: true,
      fullName: true,
      patientCode: true,
      qrToken: true,
      isArchived: true,
    },
  });
  if (!patient || patient.isArchived) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Scope strictly by patient.id to prevent cross-patient prescription IDOR.
  const prescription = await prisma.prescription.findFirst({
    where: { id, patientId: patient.id },
    select: {
      id: true,
      diagnosis: true,
      medications: true,
      advice: true,
      createdAt: true,
    },
  });
  if (!prescription) {
    return NextResponse.json({ error: "Prescription not found" }, { status: 404 });
  }

  const rawMeds = Array.isArray(prescription.medications) ? prescription.medications : [];
  const medications: PrescriptionMedication[] = rawMeds.map((item) => {
    const m = (item ?? {}) as Record<string, unknown>;
    return {
      name: String(m.name ?? "-"),
      dosage: String(m.dosage ?? "-"),
      frequency: String(m.frequency ?? "-"),
      duration: String(m.duration ?? "-"),
      instructions: m.instructions ? String(m.instructions) : undefined,
    };
  });

  const pdfBytes = await generatePrescriptionPdfBytes({
    patientName: patient.fullName,
    patientCode: patient.patientCode,
    qrToken: patient.qrToken,
    prescriptionId: prescription.id,
    createdAt: prescription.createdAt,
    diagnosis: prescription.diagnosis,
    advice: prescription.advice,
    medications,
  });

  const safeCode = patient.patientCode.replace(/[^A-Za-z0-9_-]/g, "") || "patient";
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="prescription-${safeCode}.pdf"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
