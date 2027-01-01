"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { CLINIC, getTelHref } from "@/lib/clinic";
import { useLanguage } from "./LanguageProvider";

export function SiteHeader() {
  const { lang, setLang, t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const navLinks = [
    { href: "/", label: t.nav.home },
    { href: "/treatments#hair-transplant", label: t.nav.hairTransplant },
    { href: "/treatments#other-treatments", label: t.nav.otherTreatments },
    { href: "/results", label: t.nav.results },
    { href: "/blog", label: t.nav.blog },
    { href: "/about", label: t.nav.about },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.5rem] bg-navy text-sm font-semibold text-on-navy"
          >
            PM
          </span>
          <span className="min-w-0 truncate">
            <span className="block truncate text-sm font-semibold leading-tight text-navy">
              {CLINIC.name}
            </span>
            <span className="block truncate text-[0.6875rem] leading-tight text-ink-muted">
              {t.brandSub}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-sm font-medium text-ink-secondary transition-colors hover:text-navy"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Language toggle"
            className="flex items-center rounded-[0.5rem] border border-line bg-cream p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
              className={`min-h-9 rounded-[0.375rem] px-2.5 text-xs font-medium transition-colors ${
                lang === "en" ? "bg-surface text-navy shadow-xs" : "text-ink-muted hover:text-ink"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang("bn")}
              aria-pressed={lang === "bn"}
              className={`min-h-9 rounded-[0.375rem] px-2.5 font-bn text-xs font-medium transition-colors ${
                lang === "bn" ? "bg-surface text-navy shadow-xs" : "text-ink-muted hover:text-ink"
              }`}
            >
              বাংলা
            </button>
          </div>

          <a
            href={getTelHref()}
            className="hidden items-center gap-1.5 whitespace-nowrap px-2 text-xs font-medium tabular-nums text-navy transition-colors hover:text-primary-strong xl:inline-flex"
          >
            <Phone className="h-4 w-4 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
            {CLINIC.phone}
          </a>

          <Link
            href="/book"
            className="hidden min-h-10 items-center justify-center whitespace-nowrap rounded-[var(--btn-radius)] bg-primary-strong px-[1.1em] text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover lg:inline-flex"
          >
            {t.nav.book}
          </Link>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav-drawer"
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-12 w-12 items-center justify-center rounded-[0.5rem] border border-line text-navy transition-colors hover:bg-cream lg:hidden"
          >
            {open ? (
              <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-nav-drawer"
          className="fixed inset-x-0 top-16 z-50 h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-surface px-4 pb-24 pt-4 lg:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center rounded-[0.5rem] px-3 text-base font-medium text-ink transition-colors hover:bg-cream"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/assessment"
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center rounded-[0.5rem] px-3 text-base font-medium text-primary-strong transition-colors hover:bg-primary-soft/50"
            >
              {t.nav.assessment}
            </Link>
          </nav>

          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6">
            <Link
              href="/book"
              onClick={() => setOpen(false)}
              className="touch-btn flex items-center justify-center rounded-[var(--btn-radius)] bg-primary-strong px-[1.25em] text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              {t.nav.book}
            </Link>
            <a
              href={getTelHref()}
              className="touch-btn flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-[1.25em] text-sm font-medium tabular-nums text-navy transition-colors hover:bg-cream"
            >
              <Phone className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              {CLINIC.phone}
            </a>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center justify-center text-sm font-medium text-ink-muted transition-colors hover:text-navy"
            >
              {t.nav.staffLogin}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
