"use client";

import { useState } from "react";
import Link from "next/link";
import imageCompression from "browser-image-compression";
import { CheckCircle2, ShieldCheck, Upload } from "lucide-react";
import { SCALP_STAGES } from "@/lib/clinic";
import { useLanguage } from "./LanguageProvider";

interface AssessmentResult {
  reference: string;
  selectedStage: string;
  estimatedGrafts: string;
  isNrb: boolean;
}

export function AssessmentWizard({ defaultNrb = false }: { defaultNrb?: boolean }) {
  const { lang } = useLanguage();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");
  const [selectedStage, setSelectedStage] = useState<string>("Norwood III");
  const [photoKeys, setPhotoKeys] = useState<string[]>([]);
  const [photoNames, setPhotoNames] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [isNrb, setIsNrb] = useState(defaultNrb);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AssessmentResult | null>(null);

  const stageOptions = SCALP_STAGES.filter((s) => s.gender === gender);

  const handleGenderChange = (next: "MALE" | "FEMALE") => {
    setGender(next);
    const first = SCALP_STAGES.find((s) => s.gender === next);
    if (first) setSelectedStage(first.id);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 3 - photoKeys.length);
    if (files.length === 0) return;
    setUploadNotice(null);
    setUploading(true);

    try {
      const uploadedKeys: string[] = [];
      const uploadedNames: string[] = [];

      for (const file of files) {
        const compressed = await imageCompression(file, {
          maxSizeMB: 0.4,
          maxWidthOrHeight: 1600,
          fileType: "image/webp",
          useWebWorker: true,
        });

        const presignRes = await fetch("/api/uploads/assessment-presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contentType: "image/webp",
            sizeBytes: compressed.size,
          }),
        });

        if (presignRes.status === 503) {
          setUploadNotice(
            "Cloud photo storage is not connected yet. You can still submit your scalp assessment without photos.",
          );
          break;
        }
        if (!presignRes.ok) {
          const errData = await presignRes.json().catch(() => ({}));
          setUploadNotice(errData.error ?? "Photo upload failed. Please try again.");
          break;
        }

        const { uploadUrl, storageKey } = (await presignRes.json()) as {
          uploadUrl: string;
          storageKey: string;
        };

        const putRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": "image/webp" },
          body: compressed,
        });
        if (!putRes.ok) {
          setUploadNotice("Could not finish uploading photo to cloud storage.");
          break;
        }

        uploadedKeys.push(storageKey);
        uploadedNames.push(file.name);
      }

      if (uploadedKeys.length > 0) {
        setPhotoKeys((prev) => [...prev, ...uploadedKeys].slice(0, 3));
        setPhotoNames((prev) => [...prev, ...uploadedNames].slice(0, 3));
      }
    } catch {
      setUploadNotice("Photo compression or upload failed. You may continue without photos.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (photoKeys.length > 0 && !consentGiven) {
      setError("Please confirm photo consent before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gender,
          selectedStage,
          fullName,
          phone,
          isNrb,
          notes,
          photoKeys,
          consentGiven,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Please check your details and try again.");
        return;
      }
      setResult(data as AssessmentResult);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="space-y-5 rounded-[var(--panel-radius)] border border-line bg-cream p-6 md:p-8">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-success" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-xl font-semibold text-navy">Initial assessment saved</h2>
        </div>

        <dl className="grid gap-4 rounded-[var(--card-radius)] border border-line bg-surface p-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-muted">Reference</dt>
            <dd className="mt-1 font-mono font-medium text-navy">{result.reference}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Selected stage</dt>
            <dd className="mt-1 font-mono text-navy">{result.selectedStage}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-ink-muted">Indicative estimate</dt>
            <dd className="mt-1 text-base font-medium text-navy">{result.estimatedGrafts}</dd>
          </div>
        </dl>

        <p className="text-xs leading-relaxed text-ink-secondary">
          This online guide is indicative only. A final plan is confirmed after doctor evaluation.
        </p>

        <Link
          href="/book"
          className="touch-btn inline-flex items-center justify-center rounded-[var(--btn-radius)] bg-primary-strong px-5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
        >
          Book clinic consultation
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 rounded-[var(--panel-radius)] border border-line bg-cream p-5 md:p-8">
      <div className="flex items-center gap-2" aria-label="Assessment progress">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-primary-strong" : "bg-skeleton-line"}`}
          />
        ))}
        <span className="ml-2 font-mono text-xs tabular-nums text-ink-muted">
          {step} of 3
        </span>
      </div>

      {error ? (
        <div role="alert" className="rounded-[var(--btn-radius)] border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {step === 1 ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <h2 className="text-lg font-medium text-navy">Step 1: Select hair loss pattern</h2>
            <div className="grid grid-cols-2 gap-2">
              {(["MALE", "FEMALE"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGenderChange(g)}
                  className={`touch-btn rounded-[var(--btn-radius)] border text-sm font-medium transition-colors ${
                    gender === g
                      ? "border-navy bg-navy text-on-navy"
                      : "border-line-strong bg-surface text-navy hover:bg-cream-subtle"
                  }`}
                >
                  {g === "MALE" ? "Male (Norwood)" : "Female (Ludwig)"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {stageOptions.map((stage) => {
              const active = selectedStage === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStage(stage.id)}
                  className={`rounded-[var(--card-radius)] border p-4 text-left transition-colors ${
                    active
                      ? "border-primary-strong bg-primary-soft/50"
                      : "border-line-strong bg-surface hover:bg-cream-subtle"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="clinical-tag">
                      {lang === "bn" ? stage.labelBn : stage.label}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm text-ink">
                    {lang === "bn" ? stage.summaryBn : stage.summary}
                  </p>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="touch-btn w-full rounded-[var(--btn-radius)] bg-primary-strong px-5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
          >
            Continue to photos
          </button>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-medium text-navy">Step 2: Scalp photos (optional)</h2>
            <p className="text-sm text-ink-secondary">
              Upload up to 3 photos. Files are compressed to WebP on your phone before private upload.
            </p>
          </div>

          <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--card-radius)] border border-dashed border-skeleton-line bg-surface p-6 text-center transition-colors hover:bg-cream-subtle">
            <Upload className="h-5 w-5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
            <span className="text-sm font-medium text-navy">
              {uploading ? "Compressing and uploading..." : "Tap to take or select up to 3 photos"}
            </span>
            <span className="text-xs text-ink-muted">Private clinic bucket only</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploading || photoKeys.length >= 3}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {uploadNotice ? (
            <p className="rounded-[var(--btn-radius)] border border-warning/25 bg-warning-soft px-4 py-3 text-xs text-warning">
              {uploadNotice}
            </p>
          ) : null}

          {photoNames.length > 0 ? (
            <ul className="space-y-1.5 text-xs text-ink-secondary">
              {photoNames.map((name, idx) => (
                <li key={`${name}-${idx}`} className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-success" strokeWidth={1.5} aria-hidden="true" />
                  <span className="truncate">{name}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <label className="flex items-start gap-3 rounded-[var(--card-radius)] border border-line bg-surface p-4 text-sm text-ink">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary-strong)]"
            />
            <span>
              I consent to Pure Medicare storing any uploaded scalp photos privately for doctor evaluation.
            </span>
          </label>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="touch-btn flex-1 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-4 text-sm font-medium text-navy hover:bg-cream-subtle"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              disabled={uploading}
              className="touch-btn flex-1 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-60"
            >
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          <h2 className="text-lg font-medium text-navy">Step 3: Contact details</h2>

          <div className="space-y-1.5">
            <label htmlFor="assess-name" className="block text-sm font-medium text-navy">
              Full name
            </label>
            <input
              id="assess-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 text-sm text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="assess-phone" className="block text-sm font-medium text-navy">
              Phone or WhatsApp number
            </label>
            <input
              id="assess-phone"
              type="tel"
              required
              inputMode="tel"
              placeholder="+8801XXXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 font-mono text-sm tabular-nums text-ink"
            />
          </div>

          <label className="flex items-start gap-3 rounded-[var(--card-radius)] border border-line bg-surface p-4 text-sm text-ink">
            <input
              type="checkbox"
              checked={isNrb}
              onChange={(e) => setIsNrb(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary-strong)]"
            />
            <span>I am an overseas / NRB patient planning a visit to Dhaka</span>
          </label>

          <div className="space-y-1.5">
            <label htmlFor="assess-notes" className="block text-sm font-medium text-navy">
              Additional notes <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea
              id="assess-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface p-3 text-sm text-ink"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="touch-btn flex-1 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-4 text-sm font-medium text-navy hover:bg-cream-subtle"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="touch-btn flex-1 rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Get my estimate"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
