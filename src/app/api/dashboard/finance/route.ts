import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { monthParamSchema } from "@/lib/validation-step6";

function monthBounds(monthStr: string) {
  const [y, m] = monthStr.split("-").map(Number);
  const start = new Date(Date.UTC(y!, m! - 1, 1));
  const end = new Date(Date.UTC(y!, m!, 1));
  return { start, end };
}

export async function GET(req: Request) {
  // Strictly DOCTOR only — RECEPTIONIST gets 403 + ROLE_DENIED audit log.
  const auth = await requirePermission("FINANCE_VIEW", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const parsedMonth = monthParamSchema.safeParse(url.searchParams.get("month") ?? defaultMonth);
  const month = parsedMonth.success ? parsedMonth.data : defaultMonth;
  const { start, end } = monthBounds(month);

  const [
    paymentAgg,
    expenseAgg,
    dueAgg,
    expenseByCategory,
    paymentsByMethod,
    recentExpenses,
    monthInvoices,
  ] = await Promise.all([
    prisma.payment.aggregate({
      where: {
        paidAt: { gte: start, lt: end },
        invoice: { status: { notIn: ["VOID", "REFUNDED"] } },
      },
      _sum: { amount: true },
    }),
    prisma.expense.aggregate({
      where: { expenseDate: { gte: start, lt: end } },
      _sum: { amount: true },
    }),
    prisma.invoice.aggregate({
      where: { status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { dueAmount: true },
    }),
    prisma.expense.groupBy({
      by: ["category"],
      where: { expenseDate: { gte: start, lt: end } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
    prisma.payment.groupBy({
      by: ["method"],
      where: {
        paidAt: { gte: start, lt: end },
        invoice: { status: { notIn: ["VOID", "REFUNDED"] } },
      },
      _sum: { amount: true },
    }),
    prisma.expense.findMany({
      where: { expenseDate: { gte: start, lt: end } },
      orderBy: { expenseDate: "desc" },
      take: 100,
      include: { recordedByUser: { select: { name: true } } },
    }),
    prisma.invoice.findMany({
      where: {
        createdAt: { gte: start, lt: end },
        status: { notIn: ["VOID", "REFUNDED"] },
      },
      select: { items: true },
      take: 5000,
    }),
  ]);

  // 6-month SQL-aggregated revenue vs expenses trend
  const trend: { month: string; revenue: number; expenses: number }[] = [];
  const [yr, mo] = month.split("-").map(Number);
  for (let offset = 5; offset >= 0; offset -= 1) {
    const tStart = new Date(Date.UTC(yr!, mo! - 1 - offset, 1));
    const tEnd = new Date(Date.UTC(yr!, mo! - offset, 1));
    const [pSum, eSum] = await Promise.all([
      prisma.payment.aggregate({
        where: {
          paidAt: { gte: tStart, lt: tEnd },
          invoice: { status: { notIn: ["VOID", "REFUNDED"] } },
        },
        _sum: { amount: true },
      }),
      prisma.expense.aggregate({
        where: { expenseDate: { gte: tStart, lt: tEnd } },
        _sum: { amount: true },
      }),
    ]);
    trend.push({
      month: tStart.toISOString().slice(0, 7),
      revenue: Number(pSum._sum.amount ?? 0),
      expenses: Number(eSum._sum.amount ?? 0),
    });
  }

  // Revenue billed by line-item treatment description (top 8)
  const treatmentTotals = new Map<string, number>();
  for (const inv of monthInvoices) {
    const items = Array.isArray(inv.items) ? inv.items : [];
    for (const raw of items) {
      const item = (raw ?? {}) as Record<string, unknown>;
      const label = String(item.description ?? "Other").trim().slice(0, 48) || "Other";
      const amt = Number(item.total ?? 0);
      if (Number.isFinite(amt) && amt > 0) {
        treatmentTotals.set(label, (treatmentTotals.get(label) ?? 0) + amt);
      }
    }
  }
  const byTreatment = Array.from(treatmentTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([treatment, amount]) => ({ treatment, amount }));

  const grossRevenue = Number(paymentAgg._sum.amount ?? 0);
  const totalExpenses = Number(expenseAgg._sum.amount ?? 0);

  return NextResponse.json({
    month,
    summary: {
      grossRevenue,
      totalExpenses,
      netProfit: grossRevenue - totalExpenses,
      pendingDues: Number(dueAgg._sum.dueAmount ?? 0),
    },
    trend,
    byTreatment,
    expensesByCategory: expenseByCategory.map((row) => ({
      category: row.category,
      amount: Number(row._sum.amount ?? 0),
    })),
    paymentsByMethod: paymentsByMethod.map((row) => ({
      method: row.method,
      amount: Number(row._sum.amount ?? 0),
    })),
    expenses: recentExpenses.map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      amount: e.amount.toString(),
      expenseDate: e.expenseDate.toISOString().slice(0, 10),
      notes: e.notes,
      recordedByName: e.recordedByUser.name,
    })),
  });
}
