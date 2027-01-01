"use client";

import { useEffect, useState } from "react";
import { BrandLogo } from "./BrandLogo";

const SPLASH_DURATION_MS = 2000;
const FADE_DURATION_MS = 350;

export function SplashScreen() {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setPhase("fading");
    }, SPLASH_DURATION_MS);

    const hideTimer = window.setTimeout(() => {
      setPhase("hidden");
    }, SPLASH_DURATION_MS + FADE_DURATION_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={phase === "fading"}
      className={`fixed inset-0 z-[100] flex min-h-[100dvh] flex-col items-center justify-center bg-cream px-6 text-center transition-opacity duration-300 ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-5">
        <BrandLogo className="h-20 sm:h-24" />

        <p className="text-xs text-ink-muted">Mirpur 2, Amtola, 60 Feet, Dhaka</p>

        <div
          aria-hidden="true"
          className="h-[2px] w-48 overflow-hidden rounded-full bg-line"
        >
          <div className="pm-fill-2s h-full w-full rounded-full bg-primary-strong" />
        </div>

        <span className="sr-only">Loading Pure Medicare Hair Clinic</span>
      </div>
    </div>
  );
}
