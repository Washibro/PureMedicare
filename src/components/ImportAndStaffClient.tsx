"use client";

import { useCallback, useEffect, useState } from "react";
import { Upload } from "lucide-react";

interface StaffRow {
  id: string;
  name: string;
  email: string;
  role: "DOCTOR" | "RECEPTIONIST";
  isActive: boolean;
  lastLoginAt: string | null;
}

export function ImportAndStaffClient({ currentUserId }: { currentUserId: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<{ row: number; message: string }[]>([]);
  const [busy, setBusy] = useState(false);

  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"RECEPTIONIST" | "DOCTOR">("RECEPTIONIST");
  const [staffMessage, setStaffMessage] = useState<string | null>(null);
  const [staffError, setStaffError] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    const res = await fetch("/api/dashboard/staff");
    if (res.ok) setStaff((await res.json()).items);
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const runImport = async (preview: boolean) => {
    if (!file) return;
    setBusy(true);
    setImportResult(null);
    setImportErrors([]);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("preview", preview ? "true" : "false");
      const res = await fetch("/api/dashboard/import", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setImportResult(data.error ?? "Import failed.");
        return;
      }
      if (preview) {
        setImportResult(
          `Preview ready: ${data.validCount} valid row(s), ${data.errorCount} invalid row(s) out of ${data.totalRows}.`,
        );
      } else {
        setImportResult(
          `Imported ${data.imported} patient(s), skipped ${data.skippedDuplicates} duplicate(s), ${data.errorCount} invalid row(s).`,
        );
      }
      setImportErrors(data.errors ?? []);
    } finally {
      setBusy(false);
    }
  };

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    setStaffMessage(null);
    const res = await fetch("/api/dashboard/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStaffError(d.error ?? "Unable to create staff account.");
      return;
    }
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    setStaffMessage("Staff account created.");
    void loadStaff();
  };

  const toggleActive = async (row: StaffRow) => {
    setStaffError(null);
    const res = await fetch(`/api/dashboard/staff/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !row.isActive }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStaffError(d.error ?? "Unable to update account.");
      return;
    }
    void loadStaff();
  };

  const resetPassword = async (row: StaffRow) => {
    const pw = window.prompt(`New password for ${row.email} (minimum 12 characters):`);
    if (!pw) return;
    setStaffError(null);
    setStaffMessage(null);
    const res = await fetch(`/api/dashboard/staff/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: pw }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStaffError(d.error ?? "Password reset failed.");
      return;
    }
    setStaffMessage(`Password reset for ${row.email}; prior sessions invalidated.`);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-navy">Data import and staff access</h1>
        <p className="text-sm text-ink-secondary">
          Doctor-only Google Sheets migration (CSV / Excel `.xlsx`) and staff account controls.
        </p>
      </div>

      {/* Patient Importer */}
      <section className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-navy">Import patients from CSV or Excel (.xlsx)</h2>
          <p className="text-xs text-ink-secondary">
            Expected columns: <code className="font-mono">fullName, phone, email, age, gender, address, hairLossStage</code> (max 2 MB / 2,000 rows).
          </p>
        </div>

        <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--card-radius)] border border-dashed border-dash-line bg-dash-bg p-4 text-center">
          <Upload className="h-5 w-5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
          <span className="text-xs font-medium text-navy">
            {file ? file.name : "Choose .csv or .xlsx file"}
          </span>
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!file || busy}
            onClick={() => void runImport(true)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line px-4 text-xs font-medium text-navy hover:bg-dash-bg disabled:opacity-50"
          >
            Preview validation
          </button>
          <button
            type="button"
            disabled={!file || busy}
            onClick={() => void runImport(false)}
            className="touch-btn rounded-[var(--btn-radius)] bg-primary-strong px-4 text-xs font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            {busy ? "Processing..." : "Run import"}
          </button>
        </div>

        {importResult ? (
          <p className="rounded-[var(--btn-radius)] bg-dash-bg px-3 py-2 text-xs text-navy">
            {importResult}
          </p>
        ) : null}

        {importErrors.length > 0 ? (
          <ul className="space-y-1 text-xs text-danger">
            {importErrors.map((e, i) => (
              <li key={i} className="font-mono">Row {e.row}: {e.message}</li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Staff Management */}
      <section className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
        <h2 className="text-sm font-medium text-navy">Staff accounts</h2>
        {staffMessage ? <p className="rounded-[var(--btn-radius)] bg-success-soft px-3 py-2 text-xs text-success">{staffMessage}</p> : null}
        {staffError ? <p role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-3 py-2 text-xs text-danger">{staffError}</p> : null}

        <form onSubmit={createStaff} className="grid gap-3 md:grid-cols-5">
          <input required placeholder="Full name" value={newName} onChange={(e) => setNewName(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
          <input required type="email" placeholder="Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
          <input required type="password" minLength={12} placeholder="12+ char password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value as "DOCTOR" | "RECEPTIONIST")} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm">
            <option value="RECEPTIONIST">Receptionist</option>
            <option value="DOCTOR">Doctor</option>
          </select>
          <button type="submit" className="touch-btn rounded-[var(--btn-radius)] bg-navy px-4 text-sm font-medium text-on-navy hover:bg-navy-hover">Add staff</button>
        </form>

        <div className="divide-y divide-dash-line">
          {staff.map((row) => (
            <div key={row.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-navy">
                  {row.name}{" "}
                  <span className="clinical-tag ml-1 text-[0.625rem]">{row.role}</span>
                  {!row.isActive ? <span className="ml-2 text-xs text-danger">(inactive)</span> : null}
                </p>
                <p className="font-mono text-xs text-ink-muted">{row.email}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void resetPassword(row)}
                  className="min-h-9 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy hover:bg-dash-bg"
                >
                  Reset password
                </button>
                {row.id !== currentUserId ? (
                  <button
                    type="button"
                    onClick={() => void toggleActive(row)}
                    className="min-h-9 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy hover:bg-dash-bg"
                  >
                    {row.isActive ? "Deactivate" : "Reactivate"}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
