import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Download, FileText, MessageCircle } from "lucide-react";
import { QrGateForm } from "@/components/QrGateForm";
import { CLINIC, getWhatsAppHref } from "@/lib/clinic";
import { QR_GATE_COOKIE_NAME } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { isValidQrTokenFormat, verifyQrGateCookie } from "@/lib/qr";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Patient Record",
  robots: { index: false, follow: false },
};

function formatBdt(amount: number): string {
  return `BDT ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export default async function PatientQrPortalPage(context: {
  params: Promise<{ qrToken: string }>;
}) {
  const { qrToken } = await context.params;
  if (!isValidQrTokenFormat(qrToken)) {
    notFound();
  }

  const patient = await prisma.patient.findUnique({
    where: { qrToken },
    select: {
      id: true,
      patientCode: true,
      fullName: true,
      isArchived: true,
    },
  });

  if (!patient || patient.isArchived) {
    notFound();
  }

  // Logged-in active staff bypass the 4-digit patient phone gate automatically.
  const staffAuth = await requireAuth();
  const isStaff = staffAuth.ok;

  if (!isStaff) {
    const cookieStore = await cookies();
    const gateCookie = cookieStore.get(QR_GATE_COOKIE_NAME)?.value;
    if (!verifyQrGateCookie(gateCookie, qrToken)) {
      return (
        <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-cream px-4 py-12">
          <div className="mb-6 text-center">
            <span className="clinical-tag">{CLINIC.name}</span>
          </div>
          <QrGateForm qrToken={qrToken} />
        </main>
      );
    }
  }

  // Strict patient-safe projection: never fetch clinicalNotes, allergies, medicalHistory, phone, or private photos.
  const [packages, prescriptions, invoiceAgg] = await Promise.all([
    prisma.treatmentPackage.findMany({
      where: { patientId: patient.id },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        packageName: true,
        totalSessions: true,
        completedSessions: true,
        nextDueDate: true,
        status: true,
      },
    }),
    prisma.prescription.findMany({
      where: { patientId: patient.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        diagnosis: true,
        createdAt: true,
      },
    }),
    prisma.invoice.aggregate({
      where: {
        patientId: patient.id,
        status: { notIn: ["VOID", "REFUNDED"] },
      },
      _sum: {
        totalAmount: true,
        paidAmount: true,
        dueAmount: true,
      },
    }),
  ]);

  const totalBilled = Number(invoiceAgg._sum.totalAmount ?? 0);
  const totalPaid = Number(invoiceAgg._sum.paidAmount ?? 0);
  const totalDue = Number(invoiceAgg._sum.dueAmount ?? 0);

  return (
    <main className="min-h-[100dvh] bg-cream px-4 py-8 pb-12">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between gap-3 rounded-[var(--panel-radius)] border border-line bg-navy p-5 text-on-navy">
          <div>
            <p className="text-xs text-white/75">{CLINIC.name}</p>
            <h1 className="mt-1 text-xl font-semibold">{patient.fullName}</h1>
          </div>
          <span className="rounded-[0.375rem] border border-white/25 bg-white/10 px-2.5 py-1 font-mono text-xs tabular-nums text-white">
            {patient.patientCode}
          </span>
        </header>

        {isStaff ? (
          <div className="flex items-center justify-between rounded-[var(--btn-radius)] border border-line-strong bg-surface px-4 py-3 text-xs text-navy">
            <span>Staff view unlocked</span>
            <Link
              href={`/dashboard/patients/${patient.id}`}
              className="font-medium text-primary-strong hover:underline"
            >
              Open full EMR
            </Link>
          </div>
        ) : null}

        <section className="space-y-3 rounded-[var(--panel-radius)] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium text-navy">Treatment packages</h2>
          {packages.length === 0 ? (
            <p className="text-sm text-ink-muted">No active packages recorded yet.</p>
          ) : (
            <div className="space-y-4">
              {packages.map((pkg) => {
                const pct =
                  pkg.totalSessions > 0
                    ? Math.min(100, Math.round((pkg.completedSessions / pkg.totalSessions) * 100))
                    : 0;
                return (
                  <div key={pkg.id} className="space-y-2 rounded-[var(--card-radius)] border border-line bg-cream p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-navy">{pkg.packageName}</p>
                      <span className="clinical-tag">
                        {pkg.completedSessions} of {pkg.totalSessions}
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-skeleton-line"
                      role="progressbar"
                      aria-valuenow={pkg.completedSessions}
                      aria-valuemin={0}
                      aria-valuemax={pkg.totalSessions}
                    >
                      <div
                        className="h-full rounded-full bg-primary-strong"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {pkg.nextDueDate ? (
                      <p className="text-xs text-ink-secondary">
                        Next session due:{" "}
                        <span className="font-mono tabular-nums text-navy">
                          {pkg.nextDueDate.toISOString().slice(0, 10)}
                        </span>
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-[var(--panel-radius)] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium text-navy">Payment summary</h2>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-[var(--card-radius)] border border-line bg-cream p-3">
              <dt className="text-[0.6875rem] text-ink-muted">Total</dt>
              <dd className="mt-1 font-mono text-xs font-medium tabular-nums text-navy">
                {formatBdt(totalBilled)}
              </dd>
            </div>
            <div className="rounded-[var(--card-radius)] border border-line bg-cream p-3">
              <dt className="text-[0.6875rem] text-ink-muted">Paid</dt>
              <dd className="mt-1 font-mono text-xs font-medium tabular-nums text-success">
                {formatBdt(totalPaid)}
              </dd>
            </div>
            <div className="rounded-[var(--card-radius)] border border-line bg-cream p-3">
              <dt className="text-[0.6875rem] text-ink-muted">Due</dt>
              <dd className="mt-1 font-mono text-xs font-medium tabular-nums text-primary-strong">
                {formatBdt(totalDue)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-3 rounded-[var(--panel-radius)] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium text-navy">Recent prescriptions</h2>
          {prescriptions.length === 0 ? (
            <p className="text-sm text-ink-muted">No prescriptions issued yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {prescriptions.map((rx) => (
                <li key={rx.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-navy">
                      <FileText className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                      <span className="truncate">{rx.diagnosis || "Prescription"}</span>
                    </p>
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {rx.createdAt.toISOString().slice(0, 10)}
                    </p>
                  </div>
                  <a
                    href={`/api/p/${encodeURIComponent(qrToken)}/prescriptions/${encodeURIComponent(rx.id)}/pdf`}
                    className="touch-btn inline-flex shrink-0 items-center gap-1.5 rounded-[var(--btn-radius)] border border-line-strong bg-cream px-3 text-xs font-medium text-navy hover:bg-cream-subtle"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    PDF
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3">
          <a
            href={getWhatsAppHref(`Hello Pure Medicare, I am checking my patient card (${patient.patientCode}).`)}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-btn flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 text-sm font-medium text-navy hover:bg-cream-subtle"
          >
            <MessageCircle className="h-4 w-4 text-success" strokeWidth={1.5} aria-hidden="true" />
            WhatsApp
          </a>
          <Link
            href="/book"
            className="touch-btn flex items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-3 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            <Calendar className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Book visit
          </Link>
        </div>
      </div>
    </main>
  );
}
