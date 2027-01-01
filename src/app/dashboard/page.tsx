import Link from "next/link";
import { redirect } from "next/navigation";
import { Calendar, QrCode, ScanLine, Stethoscope, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

function formatBdt(amount: number): string {
  return `BDT ${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export default async function DashboardOverviewPage(context: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const auth = await requireAuth();
  if (!auth.ok) redirect("/login");
  const sp = await context.searchParams;

  const isDoctor = hasPermission(auth.user.role, "FINANCE_VIEW");
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayDate = new Date(`${todayStr}T00:00:00.000Z`);
  const monthStart = new Date(Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), 1));

  const [todayAppointments, newLeadsCount, nrbLeadsCount, totalPatients, lowStockItems] =
    await Promise.all([
      prisma.appointment.findMany({
        where: { appointmentDate: todayDate },
        orderBy: { timeSlot: "asc" },
        take: 10,
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true } },
        },
      }),
      prisma.scalpAssessmentLead.count({ where: { status: "NEW" } }),
      prisma.scalpAssessmentLead.count({ where: { status: "NEW", isNrb: true } }),
      prisma.patient.count({ where: { isArchived: false } }),
      prisma.inventoryItem.findMany({
        orderBy: { quantity: "asc" },
        take: 10,
        select: { id: true, name: true, quantity: true, lowStockThreshold: true },
      }),
    ]);

  const lowStock = lowStockItems.filter((i) => i.quantity <= i.lowStockThreshold);

  let doctorKpis: {
    todayCollection: number;
    monthlyRevenue: number;
    monthlyExpenses: number;
    pendingDues: number;
  } | null = null;

  if (isDoctor) {
    const [todayPay, monthPay, monthExp, dueAgg] = await Promise.all([
      prisma.payment.aggregate({
        where: { paidAt: { gte: todayDate } },
        _sum: { amount: true },
      }),
      prisma.payment.aggregate({
        where: { paidAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.expense.aggregate({
        where: { expenseDate: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.invoice.aggregate({
        where: { status: { in: ["UNPAID", "PARTIAL"] } },
        _sum: { dueAmount: true },
      }),
    ]);
    doctorKpis = {
      todayCollection: Number(todayPay._sum.amount ?? 0),
      monthlyRevenue: Number(monthPay._sum.amount ?? 0),
      monthlyExpenses: Number(monthExp._sum.amount ?? 0),
      pendingDues: Number(dueAgg._sum.dueAmount ?? 0),
    };
  }

  return (
    <div className="space-y-6">
      {sp.denied === "1" ? (
        <div
          role="alert"
          className="rounded-[var(--btn-radius)] border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-warning"
        >
          That section is restricted to the Doctor role.
        </div>
      ) : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Overview</h1>
          <p className="font-mono text-xs tabular-nums text-ink-muted">{todayStr}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/scan"
            className="touch-btn inline-flex items-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
          >
            <ScanLine className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Scan patient QR
          </Link>
          <Link
            href="/dashboard/patients"
            className="touch-btn inline-flex items-center gap-2 rounded-[var(--btn-radius)] border border-dash-line bg-surface px-4 text-sm font-medium text-navy hover:bg-cream"
          >
            <Users className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Patients
          </Link>
          <Link
            href="/dashboard/qr"
            className="touch-btn inline-flex items-center gap-2 rounded-[var(--btn-radius)] border border-dash-line bg-surface px-4 text-sm font-medium text-navy hover:bg-cream"
          >
            <QrCode className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            QR hub
          </Link>
        </div>
      </div>

      {/* Shared Operational Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <p className="text-xs text-ink-muted">Today appointments</p>
          <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-navy">
            {todayAppointments.length}
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">New scalp leads</p>
            {nrbLeadsCount > 0 ? (
              <span className="clinical-tag text-[0.625rem]">NRB {nrbLeadsCount}</span>
            ) : null}
          </div>
          <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-navy">
            {newLeadsCount}
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <p className="text-xs text-ink-muted">Active patients</p>
          <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-navy">
            {totalPatients}
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <p className="text-xs text-ink-muted">Low-stock alerts</p>
          <p className="mt-2 font-mono text-2xl font-medium tabular-nums text-navy">
            {lowStock.length}
          </p>
        </div>
      </div>

      {/* Doctor-Only Financial Summary */}
      {doctorKpis ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-navy">Financial snapshot</h2>
            <span className="text-xs text-ink-muted">Doctor only</span>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
              <p className="text-xs text-ink-muted">Today collection</p>
              <p className="mt-2 font-mono text-xl font-medium tabular-nums text-navy">
                {formatBdt(doctorKpis.todayCollection)}
              </p>
            </div>
            <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
              <p className="text-xs text-ink-muted">Monthly revenue</p>
              <p className="mt-2 font-mono text-xl font-medium tabular-nums text-navy">
                {formatBdt(doctorKpis.monthlyRevenue)}
              </p>
            </div>
            <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
              <p className="text-xs text-ink-muted">Monthly net profit</p>
              <p className="mt-2 font-mono text-xl font-medium tabular-nums text-success">
                {formatBdt(doctorKpis.monthlyRevenue - doctorKpis.monthlyExpenses)}
              </p>
            </div>
            <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
              <p className="text-xs text-ink-muted">Pending dues</p>
              <p className="mt-2 font-mono text-xl font-medium tabular-nums text-primary-strong">
                {formatBdt(doctorKpis.pendingDues)}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2 pb-4">
            <h2 className="flex items-center gap-2 text-sm font-medium text-navy">
              <Calendar className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
              Today schedule
            </h2>
            <Link href="/dashboard/appointments" className="text-xs font-medium text-primary-strong hover:underline">
              View all
            </Link>
          </div>
          {todayAppointments.length === 0 ? (
            <p className="text-sm text-ink-muted">No appointments scheduled for today.</p>
          ) : (
            <ul className="divide-y divide-dash-line">
              {todayAppointments.map((appt) => (
                <li key={appt.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-navy">
                      {appt.patient?.fullName ?? appt.guestName ?? "Guest"}
                    </p>
                    <p className="truncate text-xs text-ink-muted">{appt.serviceName}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-ink-secondary">
                      {appt.timeSlot}
                    </span>
                    <span className="clinical-tag text-[0.625rem]">{appt.status}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2 pb-4">
            <h2 className="flex items-center gap-2 text-sm font-medium text-navy">
              <Stethoscope className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
              Low stock
            </h2>
          </div>
          {lowStock.length === 0 ? (
            <p className="text-sm text-ink-muted">No low-stock alerts.</p>
          ) : (
            <ul className="divide-y divide-dash-line text-sm">
              {lowStock.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="truncate text-ink">{item.name}</span>
                  <span className="font-mono text-xs tabular-nums text-danger">
                    {item.quantity} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
