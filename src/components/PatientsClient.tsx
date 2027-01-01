"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";

interface PatientRow {
  id: string;
  patientCode: string;
  fullName: string;
  phone: string;
  age: number | null;
  gender: string | null;
  hairLossStage: string | null;
  createdAt: string;
}

export function PatientsClient() {
  const router = useRouter();
  const [items, setItems] = useState<PatientRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (search.trim()) params.set("search", search.trim());
    try {
      const res = await fetch(`/api/dashboard/patients?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPatients();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadPatients]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          age: age ? Number(age) : null,
          gender: gender || null,
          address,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to register patient.");
        return;
      }
      router.push(`/dashboard/patients/${data.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Patients</h1>
          <p className="font-mono text-xs tabular-nums text-ink-muted">
            {total.toLocaleString("en-US")} active record(s)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Register patient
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
            minLength={2}
            placeholder="Full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
          />
          <input
            required
            placeholder="Phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              max={130}
              placeholder="Age"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
            />
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2 text-sm"
            >
              <option value="">Gender</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <input
            placeholder="Address (optional)"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm md:col-span-2"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="touch-btn flex-1 rounded-[var(--btn-radius)] bg-navy px-4 text-sm font-medium text-on-navy hover:bg-navy-hover disabled:opacity-60"
            >
              {saving ? "Saving..." : "Create"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line px-4 text-sm text-navy"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
        <input
          type="search"
          placeholder="Search patients by name, phone, or PM code"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-surface pl-9 pr-3 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-[var(--card-radius)] border border-dash-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-dash-line bg-dash-bg text-xs font-medium text-ink-secondary">
            <tr>
              <th className="px-4 py-3">Patient code</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Registered</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dash-line">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-xs text-ink-muted">
                  Loading patients...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-xs text-ink-muted">
                  No patients registered yet.
                </td>
              </tr>
            ) : (
              items.map((patient) => (
                <tr key={patient.id} className="hover:bg-dash-bg/60">
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/patients/${patient.id}`} className="clinical-tag">
                      {patient.patientCode}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/dashboard/patients/${patient.id}`}
                      className="font-medium text-navy hover:text-primary-strong"
                    >
                      {patient.fullName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-secondary">
                    {patient.phone}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {patient.hairLossStage ?? "-"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-muted">
                    {patient.createdAt.slice(0, 10)}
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
