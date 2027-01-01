"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import imageCompression from "browser-image-compression";
import {
  CheckCircle2,
  Download,
  MessageCircle,
  Plus,
  RefreshCw,
  Upload,
} from "lucide-react";
import { getWhatsAppHref } from "@/lib/clinic";
import { PhotoSkeleton } from "./PhotoSkeleton";

interface SessionItem {
  id: string;
  sessionNumber: number;
  visitDate: string;
  clinicalNotes: string | null;
}

interface PackageItem {
  id: string;
  packageName: string;
  totalSessions: number;
  completedSessions: number;
  nextDueDate: string | null;
  status: string;
  sessions: SessionItem[];
}

interface PrescriptionItem {
  id: string;
  diagnosis: string | null;
  advice: string | null;
  createdAt: string;
}

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  totalAmount: string;
  paidAmount: string;
  dueAmount: string;
  status: string;
  createdAt: string;
}

interface ProgressPhotoItem {
  id: string;
  stageLabel: string;
  takenAt: string;
  notes: string | null;
  signedUrl: string | null;
}

export interface PatientEmrData {
  id: string;
  patientCode: string;
  qrToken: string;
  qrDataUrl: string;
  portalUrl: string;
  fullName: string;
  phone: string;
  email: string | null;
  age: number | null;
  gender: string | null;
  address: string | null;
  allergies: string | null;
  medicalHistory: string | null;
  hairLossStage: string | null;
  packages: PackageItem[];
  prescriptions: PrescriptionItem[];
  invoices: InvoiceItem[];
}

type TabId = "overview" | "packages" | "photos" | "prescriptions" | "billing";

export function PatientEmrClient({
  patient,
  canWriteClinical,
}: {
  patient: PatientEmrData;
  canWriteClinical: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("overview");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Overview edit state
  const [fullName, setFullName] = useState(patient.fullName);
  const [phone, setPhone] = useState(patient.phone);
  const [address, setAddress] = useState(patient.address ?? "");
  const [hairLossStage, setHairLossStage] = useState(patient.hairLossStage ?? "");
  const [allergies, setAllergies] = useState(patient.allergies ?? "");
  const [medicalHistory, setMedicalHistory] = useState(patient.medicalHistory ?? "");

  // Packages state
  const [pkgName, setPkgName] = useState("");
  const [pkgSessions, setPkgSessions] = useState(6);
  const [pkgNextDue, setPkgNextDue] = useState("");

  // Photos state
  const [photos, setPhotos] = useState<ProgressPhotoItem[] | null>(null);
  const [storageReady, setStorageReady] = useState(true);
  const [stageLabel, setStageLabel] = useState("Month 1");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Prescriptions state
  const [diagnosis, setDiagnosis] = useState("");
  const [advice, setAdvice] = useState("");
  const [meds, setMeds] = useState([
    { name: "", dosage: "", frequency: "", duration: "", instructions: "" },
  ]);

  const loadPhotos = async () => {
    const res = await fetch(`/api/dashboard/patients/${patient.id}/photos`);
    if (res.ok) {
      const data = await res.json();
      setPhotos(data.items);
      setStorageReady(data.storageConfigured);
    }
  };

  const switchTab = (next: TabId) => {
    setTab(next);
    setError(null);
    setMessage(null);
    if (next === "photos" && photos === null) {
      void loadPhotos();
    }
  };

  const saveOverview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const payload: Record<string, unknown> = { fullName, phone, address };
    if (canWriteClinical) {
      payload.hairLossStage = hairLossStage;
      payload.allergies = allergies;
      payload.medicalHistory = medicalHistory;
    }
    const res = await fetch(`/api/dashboard/patients/${patient.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to update patient.");
      return;
    }
    setMessage("Patient record updated.");
    router.refresh();
  };

  const rotateQr = async () => {
    if (!window.confirm("Revoke the current QR code and issue a new one? Printed old cards will stop working.")) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/dashboard/patients/${patient.id}/rotate-qr`, {
      method: "POST",
    });
    if (!res.ok) {
      setError("Failed to rotate QR token.");
      return;
    }
    setMessage("QR token rotated. Reprint the patient ID card.");
    router.refresh();
  };

  const createPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/dashboard/patients/${patient.id}/packages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageName: pkgName,
        totalSessions: pkgSessions,
        nextDueDate: pkgNextDue,
      }),
    });
    if (!res.ok) {
      setError("Could not create package.");
      return;
    }
    setPkgName("");
    setPkgNextDue("");
    setMessage("Treatment package added.");
    router.refresh();
  };

  const checkInSession = async (packageId: string) => {
    const res = await fetch(
      `/api/dashboard/patients/${patient.id}/packages/${packageId}/session`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) },
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Unable to log session.");
      return;
    }
    setMessage("Session checked in.");
    router.refresh();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.4,
        maxWidthOrHeight: 1600,
        fileType: "image/webp",
        useWebWorker: true,
      });
      const presignRes = await fetch("/api/dashboard/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folder: "progress-photos",
          contentType: "image/webp",
          sizeBytes: compressed.size,
        }),
      });
      if (presignRes.status === 503) {
        setStorageReady(false);
        setError("Cloudflare R2 is not configured yet.");
        return;
      }
      if (!presignRes.ok) {
        setError("Upload request denied.");
        return;
      }
      const { uploadUrl, storageKey } = await presignRes.json();
      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: compressed,
      });
      if (!putRes.ok) {
        setError("Upload to R2 failed.");
        return;
      }
      const saveRes = await fetch(`/api/dashboard/patients/${patient.id}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageKey: storageKey, stageLabel }),
      });
      if (saveRes.ok) {
        setMessage("Progress photo saved.");
        await loadPhotos();
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const createPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanMeds = meds.filter((m) => m.name.trim() && m.dosage.trim());
    const res = await fetch(`/api/dashboard/patients/${patient.id}/prescriptions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diagnosis, advice, medications: cleanMeds }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to create prescription.");
      return;
    }
    setDiagnosis("");
    setAdvice("");
    setMeds([{ name: "", dosage: "", frequency: "", duration: "", instructions: "" }]);
    setMessage("Prescription created.");
    router.refresh();
  };

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "Overview & QR" },
    { id: "packages", label: "Packages" },
    { id: "photos", label: "Progress photos" },
    { id: "prescriptions", label: "Prescriptions" },
    { id: "billing", label: "Billing history" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="clinical-tag">{patient.patientCode}</span>
          <h1 className="mt-2 text-2xl font-semibold text-navy">{patient.fullName}</h1>
          <p className="font-mono text-xs tabular-nums text-ink-muted">{patient.phone}</p>
        </div>
        <a
          href={`/p/${encodeURIComponent(patient.qrToken)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="touch-btn inline-flex items-center justify-center rounded-[var(--btn-radius)] border border-dash-line bg-surface px-4 text-sm font-medium text-navy hover:bg-cream"
        >
          Preview patient portal
        </a>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => switchTab(item.id)}
            className={`min-h-10 shrink-0 rounded-[var(--btn-radius)] border px-4 text-sm font-medium transition-colors ${
              tab === item.id
                ? "border-navy bg-navy text-on-navy"
                : "border-dash-line bg-surface text-ink-secondary hover:text-navy"
            }`}
          >
            {item.label}
          </button>
        ))}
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

      {tab === "overview" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={saveOverview}
            className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 lg:col-span-2"
          >
            <h2 className="text-sm font-medium text-navy">Patient details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs text-ink-muted">Full name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-ink-muted">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
              />
            </div>

            <div className="grid gap-4 border-t border-dash-line pt-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs text-ink-muted">
                  Hair loss stage {!canWriteClinical ? "(read-only)" : ""}
                </label>
                <input
                  value={hairLossStage}
                  disabled={!canWriteClinical}
                  onChange={(e) => setHairLossStage(e.target.value)}
                  className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm disabled:opacity-70"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-ink-muted">
                  Allergies {!canWriteClinical ? "(read-only)" : ""}
                </label>
                <input
                  value={allergies}
                  disabled={!canWriteClinical}
                  onChange={(e) => setAllergies(e.target.value)}
                  className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm disabled:opacity-70"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">
                Medical history {!canWriteClinical ? "(read-only)" : ""}
              </label>
              <textarea
                rows={3}
                value={medicalHistory}
                disabled={!canWriteClinical}
                onChange={(e) => setMedicalHistory(e.target.value)}
                className="w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg p-3 text-sm disabled:opacity-70"
              />
            </div>

            <button
              type="submit"
              className="touch-btn rounded-[var(--btn-radius)] bg-navy px-5 text-sm font-medium text-on-navy hover:bg-navy-hover"
            >
              Save changes
            </button>
          </form>

          <div className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
            <h2 className="text-sm font-medium text-navy">Patient QR card</h2>
            <div className="flex flex-col items-center rounded-[var(--card-radius)] border border-dash-line bg-cream p-4">
              <img
                src={patient.qrDataUrl}
                alt={`QR code for ${patient.patientCode}`}
                className="h-44 w-44 rounded-[0.5rem] border border-dash-line bg-surface p-1"
              />
              <span className="clinical-tag mt-3">{patient.patientCode}</span>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={`/api/dashboard/patients/${patient.id}/qr-png`}
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm font-medium text-navy hover:bg-cream"
              >
                <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Download QR (PNG)
              </a>
              <a
                href={`/api/dashboard/patients/${patient.id}/qr-card/pdf`}
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-3 text-sm font-medium text-on-primary hover:bg-primary-hover"
              >
                <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Print ID card (PDF)
              </a>
              <a
                href={getWhatsAppHref(
                  `Your Pure Medicare patient card (${patient.patientCode}): ${patient.portalUrl} (verify with the last 4 digits of your registered phone).`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-dash-line px-3 text-sm font-medium text-navy hover:bg-dash-bg"
              >
                <MessageCircle className="h-4 w-4 text-success" strokeWidth={1.5} aria-hidden="true" />
                Share via WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void rotateQr()}
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-danger/30 px-3 text-xs font-medium text-danger hover:bg-danger-soft"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Revoke & reissue QR
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "packages" ? (
        <div className="space-y-5">
          <form
            onSubmit={createPackage}
            className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:grid-cols-4"
          >
            <input
              required
              placeholder="Package name (e.g., PRP 6-Session)"
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm md:col-span-2"
            />
            <input
              type="number"
              min={1}
              max={100}
              value={pkgSessions}
              onChange={(e) => setPkgSessions(Number(e.target.value))}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={pkgNextDue}
                onChange={(e) => setPkgNextDue(e.target.value)}
                className="touch-btn min-w-0 flex-1 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2 font-mono text-xs"
              />
              <button
                type="submit"
                className="touch-btn rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary"
              >
                Add
              </button>
            </div>
          </form>

          {patient.packages.length === 0 ? (
            <p className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-6 text-center text-sm text-ink-muted">
              No treatment packages yet.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {patient.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="space-y-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-medium text-navy">{pkg.packageName}</h3>
                      {pkg.nextDueDate ? (
                        <p className="font-mono text-xs tabular-nums text-ink-muted">
                          Next due: {pkg.nextDueDate}
                        </p>
                      ) : null}
                    </div>
                    <span className="clinical-tag">
                      {pkg.completedSessions} of {pkg.totalSessions}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-dash-line">
                    <div
                      className="h-full rounded-full bg-primary-strong"
                      style={{
                        width: `${Math.min(100, (pkg.completedSessions / pkg.totalSessions) * 100)}%`,
                      }}
                    />
                  </div>
                  {pkg.completedSessions < pkg.totalSessions ? (
                    <button
                      type="button"
                      onClick={() => void checkInSession(pkg.id)}
                      className="touch-btn inline-flex items-center gap-2 rounded-[var(--btn-radius)] bg-navy px-4 text-xs font-medium text-on-navy hover:bg-navy-hover"
                    >
                      <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      Check in session {pkg.completedSessions + 1}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-success">Completed</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === "photos" ? (
        <div className="space-y-5">
          {canWriteClinical ? (
            <div className="flex flex-wrap items-center gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-4">
              <input
                value={stageLabel}
                onChange={(e) => setStageLabel(e.target.value)}
                placeholder="Stage (e.g., Month 3)"
                className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
              />
              <label className="touch-btn inline-flex cursor-pointer items-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary hover:bg-primary-hover">
                <Upload className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                {uploadingPhoto ? "Uploading..." : "Upload private WebP"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            </div>
          ) : null}

          {!storageReady ? (
            <div className="rounded-[var(--card-radius)] border border-warning/25 bg-warning-soft p-4 text-xs text-warning">
              Cloudflare R2 private bucket is not configured yet. Skeleton slots are shown until keys are added.
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos === null ? (
              <p className="text-sm text-ink-muted">Loading signed photos...</p>
            ) : photos.length === 0 ? (
              <>
                <PhotoSkeleton label="Month 1 slot" aspect="aspect-[4/3]" />
                <PhotoSkeleton label="Month 3 slot" aspect="aspect-[4/3]" />
                <PhotoSkeleton label="Month 6 slot" aspect="aspect-[4/3]" />
              </>
            ) : (
              photos.map((photo) => (
                <div
                  key={photo.id}
                  className="space-y-2 rounded-[var(--card-radius)] border border-dash-line bg-surface p-3"
                >
                  {photo.signedUrl ? (
                    <img
                      src={photo.signedUrl}
                      alt={photo.stageLabel}
                      className="aspect-[4/3] w-full rounded-[0.5rem] border border-dash-line object-cover"
                    />
                  ) : (
                    <PhotoSkeleton label={photo.stageLabel} aspect="aspect-[4/3]" />
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-navy">{photo.stageLabel}</span>
                    <span className="font-mono tabular-nums text-ink-muted">
                      {photo.takenAt.slice(0, 10)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "prescriptions" ? (
        <div className="space-y-5">
          {canWriteClinical ? (
            <form
              onSubmit={createPrescription}
              className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5"
            >
              <h2 className="text-sm font-medium text-navy">New prescription (English PDF)</h2>
              <input
                placeholder="Diagnosis"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
              />
              {meds.map((med, idx) => (
                <div key={idx} className="grid gap-2 md:grid-cols-5">
                  <input
                    required
                    placeholder="Medicine"
                    value={med.name}
                    onChange={(e) =>
                      setMeds((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m)),
                      )
                    }
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2.5 text-sm"
                  />
                  <input
                    required
                    placeholder="Dosage"
                    value={med.dosage}
                    onChange={(e) =>
                      setMeds((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, dosage: e.target.value } : m)),
                      )
                    }
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2.5 text-sm"
                  />
                  <input
                    required
                    placeholder="Frequency"
                    value={med.frequency}
                    onChange={(e) =>
                      setMeds((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, frequency: e.target.value } : m)),
                      )
                    }
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2.5 text-sm"
                  />
                  <input
                    required
                    placeholder="Duration"
                    value={med.duration}
                    onChange={(e) =>
                      setMeds((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, duration: e.target.value } : m)),
                      )
                    }
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2.5 text-sm"
                  />
                  <input
                    placeholder="Instructions"
                    value={med.instructions}
                    onChange={(e) =>
                      setMeds((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, instructions: e.target.value } : m)),
                      )
                    }
                    className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2.5 text-sm"
                  />
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMeds((prev) => [
                      ...prev,
                      { name: "", dosage: "", frequency: "", duration: "", instructions: "" },
                    ])
                  }
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Add row
                </button>
                <button
                  type="submit"
                  className="min-h-10 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-xs font-medium text-on-primary"
                >
                  Issue prescription
                </button>
              </div>
              <textarea
                rows={2}
                placeholder="Advice (optional)"
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                className="w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg p-3 text-sm"
              />
            </form>
          ) : null}

          <div className="divide-y divide-dash-line rounded-[var(--card-radius)] border border-dash-line bg-surface">
            {patient.prescriptions.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-muted">No prescriptions yet.</p>
            ) : (
              patient.prescriptions.map((rx) => (
                <div key={rx.id} className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-navy">{rx.diagnosis || "Prescription"}</p>
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {rx.createdAt.slice(0, 10)}
                    </p>
                  </div>
                  <a
                    href={`/api/p/${encodeURIComponent(patient.qrToken)}/prescriptions/${encodeURIComponent(rx.id)}/pdf`}
                    className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs font-medium text-navy hover:bg-cream"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    PDF + QR
                  </a>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "billing" ? (
        <div className="space-y-3">
          <div className="flex justify-end">
            <a
              href={`/dashboard/billing?search=${encodeURIComponent(patient.patientCode)}`}
              className="min-h-10 inline-flex items-center rounded-[var(--btn-radius)] bg-primary-strong px-4 text-xs font-medium text-on-primary hover:bg-primary-hover"
            >
              Manage billing & payments
            </a>
          </div>
          <div className="overflow-x-auto rounded-[var(--card-radius)] border border-dash-line bg-surface">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-dash-line bg-dash-bg text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dash-line">
                {patient.invoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-xs text-ink-muted">
                      No invoices yet.
                    </td>
                  </tr>
                ) : (
                  patient.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-4 py-3 font-mono text-xs text-navy">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-muted">
                        {inv.createdAt.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        BDT {Number(inv.totalAmount).toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-success">
                        BDT {Number(inv.paidAmount).toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-primary-strong">
                        BDT {Number(inv.dueAmount).toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-3"><span className="clinical-tag text-[0.625rem]">{inv.status}</span></td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={`/api/dashboard/billing/${inv.id}/pdf`}
                          className="text-xs font-medium text-primary-strong hover:underline"
                        >
                          PDF
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
