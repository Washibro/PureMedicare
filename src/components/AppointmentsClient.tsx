"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { TIME_SLOTS } from "@/lib/clinic";

interface AppointmentRow {
  id: string;
  serviceName: string;
  appointmentDate: string;
  timeSlot: string;
  status: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  guestName: string | null;
  guestPhone: string | null;
  notes: string | null;
  patient: { id: string; patientCode: string; fullName: string; phone: string } | null;
}

const STATUSES = ["", "PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;

export function AppointmentsClient({ serviceNames }: { serviceNames: string[] }) {
  const [items, setItems] = useState<AppointmentRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [serviceName, setServiceName] = useState(serviceNames[0] ?? "Consultation");
  const [appointmentDate, setAppointmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[0]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (statusFilter) params.set("status", statusFilter);
    if (dateFilter) params.set("date", dateFilter);
    if (search.trim()) params.set("search", search.trim());

    try {
      const res = await fetch(`/api/dashboard/appointments?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to load appointments.");
        return;
      }
      setItems(data.items);
      setTotalPages(data.totalPages);
    } catch {
      setError("Network error while loading appointments.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, dateFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAppointments();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadAppointments]);

  const updateStatus = async (id: string, status: AppointmentRow["status"]) => {
    setError(null);
    const res = await fetch(`/api/dashboard/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not update status.");
      return;
    }
    void loadAppointments();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName,
          guestPhone,
          serviceName,
          appointmentDate,
          timeSlot,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not create appointment.");
        return;
      }
      setShowCreate(false);
      setGuestName("");
      setGuestPhone("");
      setNotes("");
      void loadAppointments();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Appointments</h1>
          <p className="text-sm text-ink-secondary">
            Manage daily bookings and update visit statuses. Cancelled slots reopen automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          New booking
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {showCreate ? (
        <form
          onSubmit={handleCreate}
          className="grid gap-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:grid-cols-3"
        >
          <input
            required
            placeholder="Patient or guest name"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
          />
          <input
            required
            placeholder="Phone number"
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
          />
          <select
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
          >
            {serviceNames.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <input
            type="date"
            required
            value={appointmentDate}
            onChange={(e) => setAppointmentDate(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
          />
          <select
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
          >
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>{slot}</option>
            ))}
          </select>
          <input
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
          />
          <div className="flex gap-2 md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="touch-btn rounded-[var(--btn-radius)] bg-navy px-5 text-sm font-medium text-on-navy hover:bg-navy-hover disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save booking"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line px-4 text-sm font-medium text-navy hover:bg-dash-bg"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
          <input
            type="search"
            placeholder="Search name, phone, service, or PM code"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg pl-9 pr-3 text-sm"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
        >
          {STATUSES.map((st) => (
            <option key={st || "ALL"} value={st}>
              {st || "All statuses"}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-[var(--card-radius)] border border-dash-line bg-surface">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-dash-line bg-dash-bg text-xs font-medium text-ink-secondary">
            <tr>
              <th className="px-4 py-3">Date & slot</th>
              <th className="px-4 py-3">Patient / guest</th>
              <th className="px-4 py-3">Treatment</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dash-line">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">
                  Loading appointments...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">
                  No appointments match your filter.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-navy">
                    <div>{row.appointmentDate.slice(0, 10)}</div>
                    <div className="text-ink-muted">{row.timeSlot}</div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-navy">
                      {row.patient?.fullName ?? row.guestName ?? "Guest"}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {row.patient ? `${row.patient.patientCode} · ${row.patient.phone}` : row.guestPhone}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ink">{row.serviceName}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for ${row.patient?.fullName ?? row.guestName ?? "appointment"}`}
                      value={row.status}
                      onChange={(e) =>
                        void updateStatus(row.id, e.target.value as AppointmentRow["status"])
                      }
                      className="min-h-9 rounded-[0.375rem] border border-dash-line bg-dash-bg px-2 font-mono text-xs text-navy"
                    >
                      {(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const).map(
                        (st) => (
                          <option key={st} value={st}>{st}</option>
                        ),
                      )}
                    </select>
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
    </div>
  );
}
