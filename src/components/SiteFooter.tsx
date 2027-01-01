"use client";

import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";
import { CLINIC, getTelHref } from "@/lib/clinic";
import { useLanguage } from "./LanguageProvider";

export function SiteFooter() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-line bg-navy text-on-navy">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[0.5rem] bg-primary-strong text-xs font-semibold text-on-primary">
              PM
            </span>
            <span className="text-base font-semibold">{CLINIC.name}</span>
          </div>
          <p className="max-w-[30ch] text-sm leading-relaxed text-white/75">
            {t.footer.summary}
          </p>
          <p className="text-xs leading-relaxed text-white/60">
            {t.footer.privacyNote}
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-medium text-white">{t.footer.useful}</h2>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link href="/results" className="hover:text-white">{t.nav.results}</Link></li>
            <li><Link href="/assessment" className="hover:text-white">{t.nav.assessment}</Link></li>
            <li><Link href="/book" className="hover:text-white">{t.nav.book}</Link></li>
            <li><Link href="/blog" className="hover:text-white">{t.nav.blog}</Link></li>
            <li><Link href="/about" className="hover:text-white">{t.nav.about}</Link></li>
            <li><Link href="/login" className="hover:text-white">{t.nav.staffLogin}</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-medium text-white">{t.footer.treatments}</h2>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link href="/treatments/sapphire-fue-hair-transplant" className="hover:text-white">Sapphire FUE</Link></li>
            <li><Link href="/treatments/fue-hair-transplant" className="hover:text-white">FUE Hair Transplant</Link></li>
            <li><Link href="/treatments/dhi-hair-transplant" className="hover:text-white">DHI Hair Transplant</Link></li>
            <li><Link href="/treatments/hair-prp-therapy" className="hover:text-white">Hair PRP Therapy</Link></li>
            <li><Link href="/treatments/gfc-prp-therapy" className="hover:text-white">GFC PRP Therapy</Link></li>
            <li><Link href="/treatments/exosome-hair-therapy" className="hover:text-white">Exosome Therapy</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-medium text-white">{t.footer.chamber}</h2>
          <ul className="space-y-2.5 text-sm text-white/75">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white/60" strokeWidth={1.5} aria-hidden="true" />
              <a href={CLINIC.mapUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                {CLINIC.address}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-white/60" strokeWidth={1.5} aria-hidden="true" />
              <a href={getTelHref()} className="tabular-nums hover:text-white">
                {CLINIC.phone}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-white/60" strokeWidth={1.5} aria-hidden="true" />
              <span className="tabular-nums">{CLINIC.hours}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-white/60">
        {CLINIC.name} · Mirpur 2, Dhaka
      </div>
    </footer>
  );
}
