import { notFound, redirect } from "next/navigation";
import { PatientEmrClient } from "@/components/PatientEmrClient";
import { prisma } from "@/lib/prisma";
import { buildPatientPortalUrl, renderQrDataUrl } from "@/lib/qr";
import { hasPermission, requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Patient EMR",
};

export default async function PatientEmrPage(context: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAuth();
  if (!auth.ok) redirect("/login");

  const { id } = await context.params;
  const patient = await prisma.patient.findFirst({
    where: { id, isArchived: false },
    include: {
      packages: {
        orderBy: { createdAt: "desc" },
        include: { sessions: { orderBy: { sessionNumber: "desc" } } },
      },
      prescriptions: { orderBy: { createdAt: "desc" } },
      invoices: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          paidAmount: true,
          dueAmount: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });

  if (!patient) notFound();

  const portalUrl = buildPatientPortalUrl(patient.qrToken);
  const qrDataUrl = await renderQrDataUrl(portalUrl, 280);

  return (
    <PatientEmrClient
      canWriteClinical={hasPermission(auth.user.role, "CLINICAL_WRITE")}
      patient={{
        id: patient.id,
        patientCode: patient.patientCode,
        qrToken: patient.qrToken,
        qrDataUrl,
        portalUrl,
        fullName: patient.fullName,
        phone: patient.phone,
        email: patient.email,
        age: patient.age,
        gender: patient.gender,
        address: patient.address,
        allergies: patient.allergies,
        medicalHistory: patient.medicalHistory,
        hairLossStage: patient.hairLossStage,
        packages: patient.packages.map((p) => ({
          id: p.id,
          packageName: p.packageName,
          totalSessions: p.totalSessions,
          completedSessions: p.completedSessions,
          nextDueDate: p.nextDueDate ? p.nextDueDate.toISOString().slice(0, 10) : null,
          status: p.status,
          sessions: p.sessions.map((s) => ({
            id: s.id,
            sessionNumber: s.sessionNumber,
            visitDate: s.visitDate.toISOString(),
            clinicalNotes: s.clinicalNotes,
          })),
        })),
        prescriptions: patient.prescriptions.map((rx) => ({
          id: rx.id,
          diagnosis: rx.diagnosis,
          advice: rx.advice,
          createdAt: rx.createdAt.toISOString(),
        })),
        invoices: patient.invoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          totalAmount: inv.totalAmount.toString(),
          paidAmount: inv.paidAmount.toString(),
          dueAmount: inv.dueAmount.toString(),
          status: inv.status,
          createdAt: inv.createdAt.toISOString(),
        })),
      }}
    />
  );
}
