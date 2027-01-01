"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Search, Trash2 } from "lucide-react";

interface PatientOption {
  id: string;
  patientCode: string;
  fullName: string;
  phone: string;
}

interface InvoiceListRow {
  id: string;
  invoiceNumber: string;
  totalAmount: string;
  paidAmount: string;
  dueAmount: string;
  status: string;
  createdAt: string;
  patient: PatientOption;
}

interface InvoiceDetail extends InvoiceListRow {
  subtotal: string;
  discount: string;
  items: { description: string; qty: number; unitPrice: number; total: number }[];
  voidReason: string | null;
  voidedAt: string | null;
  voidedByName: string | null;
  createdByName: string;
  payments: {
    id: string;
    amount: string;
    method: string;
    reference: string | null;
    paidAt: string;
    receivedByName: string;
  }[];
  auditLogs: {
    id: string;
    action: string;
    actorRole: string | null;
    details: string;
    createdAt: string;
  }[];
}

const METHODS = ["CASH", "CARD", "MOBILE_BANKING", "BANK_TRANSFER"] as const;

function fmtBdt(value: string | number): string {
  return `BDT ${Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function BillingClient({
  canVoidRefund,
  initialSearch = "",
}: {
  canVoidRefund: boolean;
  initialSearch?: string;
}) {
  const [items, setItems] = useState<InvoiceListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState(initialSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Create invoice form state
  const [showCreate, setShowCreate] = useState(false);
  const [patientQuery, setPatientQuery] = useState("");
  const [patientOptions, setPatientOptions] = useState<PatientOption[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientOption | null>(null);
  const [lineItems, setLineItems] = useState([{ description: "", qty: 1, unitPrice: 0 }]);
  const [discount, setDiscount] = useState(0);
  const [initialPayAmount, setInitialPayAmount] = useState(0);
  const [initialPayMethod, setInitialPayMethod] = useState<(typeof METHODS)[number]>("CASH");
  const [initialPayRef, setInitialPayRef] = useState("");
  const [saving, setSaving] = useState(false);

  // Invoice detail drawer state
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<(typeof METHODS)[number]>("CASH");
  const [payRef, setPayRef] = useState("");
  const [voidReason, setVoidReason] = useState("");

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (statusFilter) params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());
    try {
      const res = await fetch(`/api/dashboard/billing?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to load invoices.");
        return;
      }
      setItems(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch {
      setError("Network error while loading invoices.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadInvoices();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadInvoices]);

  useEffect(() => {
    if (!showCreate || patientQuery.trim().length < 2) {
      setPatientOptions([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/dashboard/patients?page=1&limit=8&search=${encodeURIComponent(patientQuery.trim())}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { items?: PatientOption[] } | null) => {
          if (d?.items) setPatientOptions(d.items);
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [patientQuery, showCreate]);

  const openInvoice = async (id: string) => {
    setError(null);
    setMessage(null);
    setVoidReason("");
    setPayRef("");
    const res = await fetch(`/api/dashboard/billing/${id}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not load invoice details.");
      return;
    }
    setDetail(data as InvoiceDetail);
    setPayAmount(Number(data.dueAmount) > 0 ? String(data.dueAmount) : "");
  };

  const subtotalPreview = lineItems.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.unitPrice) || 0),
    0,
  );
  const totalPreview = Math.max(0, subtotalPreview - (Number(discount) || 0));

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) {
      setError("Select a patient before creating an invoice.");
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/dashboard/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          items: lineItems,
          discount,
          ...(initialPayAmount > 0
            ? {
                initialPayment: {
                  amount: initialPayAmount,
                  method: initialPayMethod,
                  reference: initialPayRef,
                },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to create invoice.");
        return;
      }
      setShowCreate(false);
      setSelectedPatient(null);
      setPatientQuery("");
      setLineItems([{ description: "", qty: 1, unitPrice: 0 }]);
      setDiscount(0);
      setInitialPayAmount(0);
      setInitialPayRef("");
      setMessage(`Invoice ${data.invoiceNumber} created.`);
      await loadInvoices();
      await openInvoice(data.id);
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/dashboard/billing/${detail.id}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Unable to record payment.");
      return;
    }
    setMessage("Installment payment recorded.");
    await loadInvoices();
    await openInvoice(detail.id);
  };

  const handleVoidRefund = async (action: "VOID" | "REFUND") => {
    if (!detail) return;
    if (voidReason.trim().length < 5) {
      setError("Enter a reason (minimum 5 characters).");
      return;
    }
    if (!window.confirm(`Confirm ${action} on ${detail.invoiceNumber}? This is recorded in the immutable audit log.`)) {
      return;
    }
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/dashboard/billing/${detail.id}/void`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason: voidReason.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? `Unable to ${action.toLowerCase()} invoice.`);
      return;
    }
    setMessage(`Invoice marked ${data.status}.`);
    await loadInvoices();
    await openInvoice(detail.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Billing and invoices</h1>
          <p className="font-mono text-xs tabular-nums text-ink-muted">
            {total.toLocaleString("en-US")} invoice(s) · paid invoices can never be deleted
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          New invoice
        </button>
      </div>

      {message ? (
        <div className="rounded-[var(--btn-radius)] bg-success-soft px-4 py-3 text-sm text-success">
          {message}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <form
          onSubmit={handleCreateInvoice}
          className="space-y-5 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5"
        >
          <h2 className="text-sm font-medium text-navy">Create itemized invoice</h2>

          <div className="space-y-2">
            <label className="text-xs text-ink-muted">Patient</label>
            {selectedPatient ? (
              <div className="flex items-center justify-between rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 py-2.5 text-sm">
                <span className="font-medium text-navy">
                  {selectedPatient.fullName}{" "}
                  <span className="font-mono text-xs text-ink-muted">
                    ({selectedPatient.patientCode})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPatient(null)}
                  className="text-xs font-medium text-primary-strong hover:underline"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  type="search"
                  placeholder="Type at least 2 characters (name, phone, PM-1001)"
                  value={patientQuery}
                  onChange={(e) => setPatientQuery(e.target.value)}
                  className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
                />
                {patientOptions.length > 0 ? (
                  <ul className="divide-y divide-dash-line rounded-[var(--btn-radius)] border border-dash-line bg-surface">
                    {patientOptions.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPatient(p);
                            setPatientOptions([]);
                          }}
                          className="flex min-h-10 w-full items-center justify-between px-3 text-left text-sm hover:bg-dash-bg"
                        >
                          <span className="font-medium text-navy">{p.fullName}</span>
                          <span className="font-mono text-xs tabular-nums text-ink-muted">
                            {p.patientCode} · {p.phone}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs text-ink-muted">Line items</div>
            {lineItems.map((item, idx) => (
              <div key={idx} className="grid gap-2 md:grid-cols-12">
                <input
                  required
                  placeholder="Service or item description"
                  value={item.description}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row)),
                    )
                  }
                  className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm md:col-span-6"
                />
                <input
                  type="number"
                  min={1}
                  required
                  placeholder="Qty"
                  value={item.qty}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, qty: Number(e.target.value) } : row)),
                    )
                  }
                  className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm md:col-span-2"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  placeholder="Unit price"
                  value={item.unitPrice}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, unitPrice: Number(e.target.value) } : row,
                      ),
                    )
                  }
                  className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm md:col-span-3"
                />
                <button
                  type="button"
                  disabled={lineItems.length <= 1}
                  onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove line item"
                  className="touch-btn flex items-center justify-center rounded-[var(--btn-radius)] border border-dash-line text-ink-muted hover:text-danger disabled:opacity-40 md:col-span-1"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setLineItems((prev) => [...prev, { description: "", qty: 1, unitPrice: 0 }])}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy hover:bg-dash-bg"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              Add item
            </button>
          </div>

          <div className="grid gap-4 border-t border-dash-line pt-4 md:grid-cols-4">
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Discount (BDT)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(Number(e.target.value))}
                className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Initial payment (optional)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={initialPayAmount}
                onChange={(e) => setInitialPayAmount(Number(e.target.value))}
                className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Payment method</label>
              <select
                value={initialPayMethod}
                onChange={(e) => setInitialPayMethod(e.target.value as (typeof METHODS)[number])}
                className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Reference (optional)</label>
              <input
                placeholder="Trx ID"
                value={initialPayRef}
                onChange={(e) => setInitialPayRef(e.target.value)}
                className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-dash-line pt-4">
            <div className="font-mono text-sm tabular-nums text-navy">
              Total: <strong>{fmtBdt(totalPreview)}</strong>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="touch-btn rounded-[var(--btn-radius)] bg-primary-strong px-5 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? "Creating..." : "Create invoice"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="touch-btn rounded-[var(--btn-radius)] border border-dash-line px-4 text-sm text-navy"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-4 md:grid-cols-3">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
          <input
            type="search"
            placeholder="Search invoice number, patient name, phone, or PM code"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="UNPAID">UNPAID</option>
          <option value="PARTIAL">PARTIAL</option>
          <option value="PAID">PAID</option>
          <option value="VOID">VOID</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-[var(--card-radius)] border border-dash-line bg-surface">
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead className="border-b border-dash-line bg-dash-bg text-xs font-medium text-ink-secondary">
            <tr>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Paid</th>
              <th className="px-4 py-3 text-right">Due</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dash-line">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-ink-muted">
                  Loading invoices...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-ink-muted">
                  No invoices found.
                </td>
              </tr>
            ) : (
              items.map((inv) => (
                <tr
                  key={inv.id}
                  onClick={() => void openInvoice(inv.id)}
                  className="cursor-pointer hover:bg-dash-bg/60"
                >
                  <td className="px-4 py-3 font-mono text-xs text-navy">
                    <div>{inv.invoiceNumber}</div>
                    <div className="text-ink-muted">{inv.createdAt.slice(0, 10)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-navy">{inv.patient.fullName}</div>
                    <div className="font-mono text-xs text-ink-muted">{inv.patient.patientCode}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {fmtBdt(inv.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-success">
                    {fmtBdt(inv.paidAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-primary-strong">
                    {fmtBdt(inv.dueAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="clinical-tag text-[0.625rem]">{inv.status}</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="min-h-9 rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 font-medium text-navy disabled:opacity-50"
          >
            Previous
          </button>
          <span className="font-mono tabular-nums">Page {page} of {totalPages}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="min-h-9 rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 font-medium text-navy disabled:opacity-50"
          >
            Next
          </button>
        </div>
      ) : null}

      {/* Invoice Detail Modal */}
      {detail ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/40 p-4">
          <div className="max-h-[90dvh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-[var(--panel-radius)] border border-dash-line bg-surface p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-mono text-lg font-medium text-navy">
                    {detail.invoiceNumber}
                  </h2>
                  <span className="clinical-tag text-[0.625rem]">{detail.status}</span>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  {detail.patient.fullName} ({detail.patient.patientCode}) · created by {detail.createdByName}
                </p>
              </div>
              <div className="flex gap-2">
                <a
                  href={`/api/dashboard/billing/${detail.id}/pdf`}
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs font-medium text-navy hover:bg-cream"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  PDF + QR
                </a>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="min-h-10 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy"
                >
                  Close
                </button>
              </div>
            </div>

            {detail.voidReason ? (
              <div className="rounded-[var(--btn-radius)] bg-danger-soft px-3 py-2 text-xs text-danger">
                {detail.status} by {detail.voidedByName ?? "Doctor"}: {detail.voidReason}
              </div>
            ) : null}

            <div className="overflow-x-auto rounded-[var(--card-radius)] border border-dash-line">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-dash-line bg-dash-bg text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Unit</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dash-line">
                  {detail.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 text-ink">{item.description}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{item.qty}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtBdt(item.unitPrice)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtBdt(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="grid grid-cols-3 gap-2 rounded-[var(--card-radius)] border border-dash-line bg-dash-bg p-3 text-center text-xs">
              <div>
                <dt className="text-ink-muted">Total</dt>
                <dd className="mt-1 font-mono font-medium tabular-nums text-navy">{fmtBdt(detail.totalAmount)}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Paid</dt>
                <dd className="mt-1 font-mono font-medium tabular-nums text-success">{fmtBdt(detail.paidAmount)}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Due</dt>
                <dd className="mt-1 font-mono font-medium tabular-nums text-primary-strong">{fmtBdt(detail.dueAmount)}</dd>
              </div>
            </dl>

            {/* Installment Payment Form */}
            {(detail.status === "UNPAID" || detail.status === "PARTIAL") ? (
              <form onSubmit={handleRecordPayment} className="space-y-3 rounded-[var(--card-radius)] border border-dash-line p-4">
                <h3 className="text-xs font-medium text-navy">Record installment payment</h3>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="number"
                    min="0.01"
                    max={detail.dueAmount}
                    step="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="Amount"
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
                  />
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as (typeof METHODS)[number])}
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
                  >
                    {METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Reference (optional)"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="touch-btn rounded-[var(--btn-radius)] bg-navy px-4 text-xs font-medium text-on-navy hover:bg-navy-hover"
                >
                  Save payment
                </button>
              </form>
            ) : null}

            {/* Payment History */}
            {detail.payments.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-navy">Payments</h3>
                <ul className="divide-y divide-dash-line rounded-[var(--card-radius)] border border-dash-line text-xs">
                  {detail.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <div>
                        <span className="font-mono text-navy">{p.method}</span>
                        <span className="ml-2 text-ink-muted">{p.paidAt.slice(0, 10)} · {p.receivedByName}</span>
                        {p.reference ? <span className="ml-2 font-mono text-ink-muted">#{p.reference}</span> : null}
                      </div>
                      <span className="font-mono font-medium tabular-nums text-success">
                        {fmtBdt(p.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Doctor-Only Void / Refund */}
            {canVoidRefund && detail.status !== "VOID" && detail.status !== "REFUNDED" ? (
              <div className="space-y-3 rounded-[var(--card-radius)] border border-danger/25 bg-danger-soft/40 p-4">
                <h3 className="text-xs font-medium text-danger">Doctor action: Void or refund</h3>
                <input
                  placeholder="Required reason (logged permanently)"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 text-sm"
                />
                {Number(detail.paidAmount) === 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleVoidRefund("VOID")}
                    className="min-h-10 rounded-[var(--btn-radius)] bg-danger px-4 text-xs font-medium text-white"
                  >
                    Void unpaid invoice
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleVoidRefund("REFUND")}
                    className="min-h-10 rounded-[var(--btn-radius)] bg-danger px-4 text-xs font-medium text-white"
                  >
                    Mark refunded
                  </button>
                )}
              </div>
            ) : null}

            {/* Doctor-Only Audit Trail */}
            {canVoidRefund && detail.auditLogs.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-navy">Immutable audit trail</h3>
                <ul className="divide-y divide-dash-line rounded-[var(--card-radius)] border border-dash-line text-xs">
                  {detail.auditLogs.map((log) => (
                    <li key={log.id} className="space-y-0.5 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-navy">{log.action}</span>
                        <span className="font-mono text-ink-muted">{log.createdAt.slice(0, 16).replace("T", " ")}</span>
                      </div>
                      <p className="text-ink-secondary">{log.details}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
