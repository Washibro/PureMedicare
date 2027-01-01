"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { sanitizeCallbackUrl } from "@/lib/validation-dashboard";

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const safeCallback = sanitizeCallbackUrl(callbackUrl, "/dashboard");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl: safeCallback,
      });

      if (!result || result.error) {
        setError("Invalid credentials or account temporarily locked. Try again later.");
        return;
      }

      router.replace(safeCallback);
      router.refresh();
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-sm space-y-5 rounded-[var(--panel-radius)] border border-dash-line bg-surface p-6 shadow-[var(--shadow-soft)]"
    >
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-navy">
          <span className="flex h-8 w-8 items-center justify-center rounded-[0.5rem] bg-navy text-xs font-semibold text-on-navy">
            PM
          </span>
          <span className="text-sm font-semibold">Pure Medicare</span>
        </div>
        <h1 className="pt-1 text-xl font-semibold text-navy">Staff sign in</h1>
        <p className="text-sm text-ink-secondary">
          Authorized clinic staff only. Sessions expire after 8 hours.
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
        <label htmlFor="login-email" className="block text-sm font-medium text-navy">
          Email
        </label>
        <input
          id="login-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 text-sm text-ink"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="login-password" className="block text-sm font-medium text-navy">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 text-sm text-ink"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="touch-btn w-full rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
      >
        {loading ? "Signing in..." : "Sign in"}
      </button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        5 failed attempts lock access for 15 minutes
      </p>
    </form>
  );
}
