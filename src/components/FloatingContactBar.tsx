"use client";

import Link from "next/link";
import { Calendar, MessageCircle, Phone } from "lucide-react";
import { getTelHref, getWhatsAppHref } from "@/lib/clinic";
import { useLanguage } from "./LanguageProvider";

export function FloatingContactBar() {
  const { lang, t } = useLanguage();
  const waMessage =
    lang === "bn"
      ? "আসসালামু আলাইকুম, পিওর মেডিকেয়ার মিরপুর ২ চেম্বারে অ্যাপয়েন্টমেন্ট সম্পর্কে জানতে চাই।"
      : "Hello Pure Medicare, I would like to ask about an appointment at your Mirpur 2 clinic.";

  return (
    <>
      {/* Mobile sticky thumb-accessible bottom action bar */}
      <nav
        aria-label="Quick clinic actions"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <div className="grid grid-cols-3 gap-2 px-3 py-2">
          <a
            href={getTelHref()}
            className="touch-btn flex items-center justify-center gap-1.5 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-2 text-xs font-medium text-navy transition-colors hover:bg-cream"
          >
            <Phone className="h-4 w-4 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate">{t.bottomBar.call}</span>
          </a>
          <a
            href={getWhatsAppHref(waMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-btn flex items-center justify-center gap-1.5 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-2 text-xs font-medium text-navy transition-colors hover:bg-cream"
          >
            <MessageCircle className="h-4 w-4 text-success" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate">{t.bottomBar.whatsapp}</span>
          </a>
          <Link
            href="/book"
            className="touch-btn flex items-center justify-center gap-1.5 rounded-[var(--btn-radius)] bg-primary-strong px-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
          >
            <Calendar className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate">{t.bottomBar.book}</span>
          </Link>
        </div>
      </nav>

      {/* Desktop floating WhatsApp link */}
      <a
        href={getWhatsAppHref(waMessage)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-6 right-6 z-40 hidden min-h-12 items-center gap-2 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-4 text-sm font-medium text-navy shadow-[var(--shadow-soft)] transition-colors hover:bg-cream md:inline-flex"
      >
        <MessageCircle className="h-4 w-4 text-success" strokeWidth={1.5} aria-hidden="true" />
        <span>WhatsApp</span>
      </a>
    </>
  );
}
