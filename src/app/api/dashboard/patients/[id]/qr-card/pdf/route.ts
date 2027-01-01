import { NextResponse } from "next/server";
import { generatePatientIdCardPdfBytes } from "@/lib/pdf";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("QR_SCAN_AND_GENERATE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const patient = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    select: { fullName: true, patientCode: true, qrToken: true },
  });
  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  const pdfBytes = await generatePatientIdCardPdfBytes({
    patientName: patient.fullName,
    patientCode: patient.patientCode,
    qrToken: patient.qrToken,
  });
  const safeCode = patient.patientCode.replace(/[^A-Za-z0-9_-]/g, "") || "patient";

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="id-card-${safeCode}.pdf"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
