import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="clinical-tag">404</span>
      <h1 className="text-2xl font-semibold text-navy">Page not found</h1>
      <p className="max-w-[40ch] text-sm text-ink-secondary">
        The page or patient record link you opened does not exist or is no longer active.
      </p>
      <Link
        href="/"
        className="touch-btn inline-flex items-center justify-center rounded-[var(--btn-radius)] bg-primary-strong px-5 text-sm font-medium text-on-primary hover:bg-primary-hover"
      >
        Return home
      </Link>
    </main>
  );
}
