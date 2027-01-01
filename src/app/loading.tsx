import { BrandLogo } from "@/components/BrandLogo";

export default function Loading() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="flex min-h-[100dvh] flex-col items-center justify-center bg-cream px-6 text-center"
    >
      <div className="flex flex-col items-center gap-5">
        <BrandLogo className="h-20 sm:h-24" />

        <p className="text-xs text-ink-muted">Mirpur 2, Amtola, 60 Feet, Dhaka</p>

        <div
          aria-hidden="true"
          className="h-[2px] w-48 overflow-hidden rounded-full bg-line"
        >
          <div className="pm-progress-bar h-full w-2/5 rounded-full bg-primary-strong" />
        </div>

        <span className="sr-only">Loading Pure Medicare Hair Clinic</span>
      </div>
    </main>
  );
}
