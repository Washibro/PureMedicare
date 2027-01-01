import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPatientPortalUrl, renderQrPngBuffer } from "@/lib/qr";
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
    select: { patientCode: true, qrToken: true },
  });
  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  const png = await renderQrPngBuffer(buildPatientPortalUrl(patient.qrToken), 512);
  const safeCode = patient.patientCode.replace(/[^A-Za-z0-9_-]/g, "") || "patient";

  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="qr-${safeCode}.png"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
