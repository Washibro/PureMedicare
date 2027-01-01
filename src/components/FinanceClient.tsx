"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface FinancePayload {
  month: string;
  summary: {
    grossRevenue: number;
    totalExpenses: number;
    netProfit: number;
    pendingDues: number;
  };
  trend: { month: string; revenue: number; expenses: number }[];
  byTreatment: { treatment: string; amount: number }[];
  expensesByCategory: { category: string; amount: number }[];
  paymentsByMethod: { method: string; amount: number }[];
  expenses: {
    id: string;
    title: string;
    category: string;
    amount: string;
    expenseDate: string;
    notes: string | null;
    recordedByName: string;
  }[];
}

const EXPENSE_CATEGORIES = [
  "RENT",
  "SALARY",
  "UTILITIES",
  "MARKETING",
  "CONSUMABLES",
  "EQUIPMENT",
  "OTHER",
] as const;

function fmtBdt(n: number): string {
  return `BDT ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function FinanceClient() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<FinancePayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<(typeof EXPENSE_CATEGORIES)[number]>("CONSUMABLES");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadFinance = useCallback(async () => {
    setError(null);
    const res = await fetch(`/api/dashboard/finance?month=${encodeURIComponent(month)}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Unable to load finance report.");
      return;
    }
    setData(json as FinancePayload);
  }, [month]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          amount: Number(amount),
          expenseDate,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to save expense.");
        return;
      }
      setTitle("");
      setAmount("");
      setNotes("");
      await loadFinance();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!window.confirm("Delete this expense record? This action is audit-logged.")) return;
    const res = await fetch(`/api/dashboard/expenses/${id}`, { method: "DELETE" });
    if (res.ok) await loadFinance();
  };

  const maxCategory = Math.max(
    1,
    ...(data?.expensesByCategory.map((c) => c.amount) ?? [1]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Finance and profit</h1>
          <p className="text-sm text-ink-secondary">
            Doctor-only monthly ledger, SQL-aggregated metrics, and safe exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Report month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 font-mono text-sm"
          />
          <a
            href={`/api/dashboard/finance/export?format=csv&month=${encodeURIComponent(month)}`}
            className="touch-btn inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 text-xs font-medium text-navy hover:bg-dash-bg"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            CSV
          </a>
          <a
            href={`/api/dashboard/finance/export?format=xlsx&month=${encodeURIComponent(month)}`}
            className="touch-btn inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] bg-navy px-3 text-xs font-medium text-on-navy hover:bg-navy-hover"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Excel (.xlsx)
          </a>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <p className="text-xs text-ink-muted">Gross revenue</p>
          <p className="mt-2 font-mono text-xl font-medium tabular-nums text-navy">
            {fmtBdt(data?.summary.grossRevenue ?? 0)}
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <p className="text-xs text-ink-muted">Expenses</p>
          <p className="mt-2 font-mono text-xl font-medium tabular-nums text-navy">
            {fmtBdt(data?.summary.totalExpenses ?? 0)}
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <p className="text-xs text-ink-muted">Net profit</p>
          <p className="mt-2 font-mono text-xl font-medium tabular-nums text-success">
            {fmtBdt(data?.summary.netProfit ?? 0)}
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <p className="text-xs text-ink-muted">Pending dues</p>
          <p className="mt-2 font-mono text-xl font-medium tabular-nums text-primary-strong">
            {fmtBdt(data?.summary.pendingDues ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-navy">Six-month revenue vs expenses</h2>
            <span className="font-mono text-xs text-ink-muted">BDT</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.trend ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip />
                <Bar dataKey="revenue" name="Revenue" fill="#a64827" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
          <h2 className="text-sm font-medium text-navy">Expenses by category</h2>
          {!data || data.expensesByCategory.length === 0 ? (
            <p className="text-xs text-ink-muted">No expenses logged this month.</p>
          ) : (
            <ul className="space-y-3">
              {data.expensesByCategory.map((row) => (
                <li key={row.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink">{row.category}</span>
                    <span className="font-mono tabular-nums text-navy">{fmtBdt(row.amount)}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-dash-bg">
                    <div
                      className="h-full rounded-full bg-navy"
                      style={{ width: `${Math.round((row.amount / maxCategory) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {data && data.byTreatment.length > 0 ? (
            <div className="border-t border-dash-line pt-4">
              <h3 className="mb-2 text-xs font-medium text-navy">Top billed treatments</h3>
              <ul className="space-y-1.5 text-xs">
                {data.byTreatment.map((row) => (
                  <li key={row.treatment} className="flex items-center justify-between gap-2">
                    <span className="truncate text-ink-secondary">{row.treatment}</span>
                    <span className="shrink-0 font-mono tabular-nums text-navy">
                      {fmtBdt(row.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      <form
        onSubmit={handleAddExpense}
        className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:grid-cols-6"
      >
        <input
          required
          placeholder="Expense title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm md:col-span-2"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as (typeof EXPENSE_CATEGORIES)[number])}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
        >
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input
          type="number"
          min="0.01"
          step="0.01"
          required
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
        />
        <input
          type="date"
          value={expenseDate}
          onChange={(e) => setExpenseDate(e.target.value)}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
        />
        <button
          type="submit"
          disabled={saving}
          className="touch-btn inline-flex items-center justify-center gap-1.5 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-60"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Log
        </button>
        <input
          placeholder="Optional notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm md:col-span-6"
        />
      </form>

      <div className="overflow-x-auto rounded-[var(--card-radius)] border border-dash-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-dash-line bg-dash-bg text-xs font-medium text-ink-secondary">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dash-line">
            {!data || data.expenses.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-xs text-ink-muted">
                  No expenses logged for {month}.
                </td>
              </tr>
            ) : (
              data.expenses.map((exp) => (
                <tr key={exp.id}>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-muted">
                    {exp.expenseDate}
                  </td>
                  <td className="px-4 py-3 font-medium text-navy">{exp.title}</td>
                  <td className="px-4 py-3"><span className="clinical-tag text-[0.625rem]">{exp.category}</span></td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-navy">
                    {fmtBdt(Number(exp.amount))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      aria-label={`Delete ${exp.title}`}
                      onClick={() => void handleDeleteExpense(exp.id)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[0.375rem] text-ink-muted hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
