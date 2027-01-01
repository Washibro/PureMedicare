"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export function QrGateForm({ qrToken }: { qrToken: string }) {
  const router = useRouter();
  const [last4, setLast4] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/p/${encodeURIComponent(qrToken)}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ last4 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Verification failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-sm space-y-5 rounded-[var(--panel-radius)] border border-line bg-surface p-6 shadow-[var(--shadow-soft)]"
    >
      <div className="space-y-2 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-line bg-cream text-navy">
          <Lock className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold text-navy">Verify your patient record</h1>
        <p className="text-sm text-ink-secondary">
          Enter the last 4 digits of your registered phone number to view your treatment progress.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-[var(--btn-radius)] border border-danger/25 bg-danger-soft px-3 py-2.5 text-xs text-danger"
        >
          {error}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="qr-last4" className="sr-only">
          Last 4 digits of phone number
        </label>
        <input
          id="qr-last4"
          type="text"
          inputMode="numeric"
          pattern="\d{4}"
          maxLength={4}
          required
          autoComplete="one-time-code"
          placeholder="0000"
          value={last4}
          onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
          className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-cream px-4 text-center font-mono text-2xl tracking-[0.35em] tabular-nums text-navy"
        />
      </div>

      <button
        type="submit"
        disabled={loading || last4.length !== 4}
        className="touch-btn w-full rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
      >
        {loading ? "Verifying..." : "Unlock record"}
      </button>

      <p className="text-center text-xs text-ink-muted">
        Access stays unlocked on this device for 15 minutes.
      </p>
    </form>
  );
}
