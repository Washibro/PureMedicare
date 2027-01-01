"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
} from "lucide-react";
import { CLINIC, getTelHref, getWhatsAppHref } from "@/lib/clinic";
import { FaqAccordion } from "./FaqAccordion";
import { useLanguage } from "./LanguageProvider";
import { PhotoSkeleton } from "./PhotoSkeleton";
import { VideoShowcase } from "./VideoShowcase";

export interface PublicServiceCard {
  id: string;
  name: string;
  nameBn: string | null;
  slug: string;
  category: "HAIR_TRANSPLANT" | "OTHER_TREATMENT";
  shortSummary: string;
  shortSummaryBn: string | null;
  coverImage: string | null;
  priceRangeLabel: string | null;
}

export interface PublicCaseCard {
  id: string;
  treatmentType: string;
  graftCount: string | null;
  patientLabel: string | null;
  hairLossStage: string | null;
  beforeImage: string | null;
  duringImage: string | null;
  afterImage: string | null;
  timelineLabel: string;
}

export interface PublicAwardCard {
  id: string;
  title: string;
  organization: string;
  year: string | null;
  imageUrl: string | null;
}

export interface PublicBlogCard {
  id: string;
  title: string;
  titleBn: string | null;
  slug: string;
  excerpt: string;
  excerptBn: string | null;
  coverImage: string | null;
  publishedAt: string | null;
}

interface HomeViewProps {
  services: PublicServiceCard[];
  cases: PublicCaseCard[];
  awards: PublicAwardCard[];
  posts: PublicBlogCard[];
}

export function HomeView({ services, cases, awards, posts }: HomeViewProps) {
  const { lang, t } = useLanguage();
  const waMsg =
    lang === "bn"
      ? "হ্যালো পিওর মেডিকেয়ার, আমি মিরপুর ২ চেম্বারে পরামর্শ নিতে চাই।"
      : "Hello Pure Medicare, I would like to schedule a consultation at Mirpur 2.";

  const transplantServices = services.filter((s) => s.category === "HAIR_TRANSPLANT");
  const otherServices = services.filter((s) => s.category === "OTHER_TREATMENT");

  return (
    <div className="divide-y divide-line">
      {/* 1. Hero Banner */}
      <section className="bg-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 md:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <span className="clinical-tag">
              <MapPin className="h-3.5 w-3.5 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
              {t.hero.badge}
            </span>

            <h1 className="max-w-[18ch] text-[2rem] font-semibold leading-[1.12] tracking-[-0.02em] text-navy md:text-[2.75rem]">
              {t.hero.headline}
            </h1>

            <p className="max-w-[46ch] text-base leading-relaxed text-ink-secondary">
              {t.hero.subcopy}
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/book"
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-[1.35em] text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
              >
                <Calendar className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                {t.hero.primaryCta}
              </Link>
              <a
                href={getTelHref()}
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-[1.35em] text-sm font-medium text-navy transition-colors hover:bg-cream-subtle"
              >
                <Phone className="h-4 w-4 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
                {t.hero.secondaryCta}
              </a>
            </div>

            <a
              href="#video-showcase"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary-strong transition-colors hover:text-primary-hover"
            >
              {t.hero.videoLink}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>

          <div className="lg:col-span-6">
            <PhotoSkeleton
              icon="medical"
              aspect="aspect-[4/3]"
              label="Clinic hero photograph slot"
              sublabel="Mirpur 2 reception or procedure room (1600x1200 WebP)"
              className="rounded-[var(--panel-radius)]"
            />
          </div>
        </div>
      </section>

      {/* 2. Trust Stats Strip (visibly marked placeholders — no invented figures) */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
          <div className="grid grid-cols-3 gap-3 md:gap-6">
            {[
              { value: "[Years]", label: t.stats.yearsLabel },
              { value: "[Count]", label: t.stats.proceduresLabel },
              { value: "[Rating]", label: t.stats.reviewsLabel },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[var(--card-radius)] border border-line bg-cream px-3 py-4 text-center md:px-6 md:py-5"
              >
                <p className="font-mono text-lg font-medium tabular-nums text-navy md:text-2xl">
                  {item.value}
                </p>
                <p className="mt-1 text-xs leading-snug text-ink-secondary md:text-sm">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-ink-muted">{t.stats.placeholderNote}</p>
        </div>
      </section>

      {/* 3. Hair Restoration Care Intro */}
      <section className="bg-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 md:py-16 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="max-w-[24ch] text-2xl font-semibold leading-tight text-navy md:text-3xl">
              {t.intro.title}
            </h2>
            <p className="max-w-[58ch] text-base leading-relaxed text-ink-secondary">
              {t.intro.body}
            </p>
            <div className="pt-2">
              <Link
                href="/assessment"
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-navy bg-navy px-[1.35em] text-sm font-medium text-on-navy transition-colors hover:bg-navy-hover"
              >
                {t.intro.cta}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="rounded-[var(--card-radius)] border border-line bg-surface p-4">
              <ShieldCheck className="h-5 w-5 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-navy">Private EMR</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Role-based staff access and private scalp records
              </p>
            </div>
            <div className="rounded-[var(--card-radius)] border border-line bg-surface p-4">
              <Clock className="h-5 w-5 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-navy">QR follow-up</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Track session progress and due dates on your phone
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Three-Stage Results Carousel (Before | During | After) */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 md:py-16 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.results.title}</h2>
              <p className="max-w-[52ch] text-sm text-ink-secondary md:text-base">
                {t.results.subtitle}
              </p>
            </div>
            <Link
              href="/results"
              className="touch-btn inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary-strong transition-colors hover:text-primary-hover sm:self-auto"
            >
              {t.results.viewAll}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <div className="snap-strip -mx-4 gap-4 px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3">
            {(cases.length > 0
              ? cases
              : [
                  {
                    id: "slot-1",
                    treatmentType: "Sapphire FUE",
                    graftCount: "[Graft count]",
                    patientLabel: null,
                    hairLossStage: "Norwood III",
                    beforeImage: null,
                    duringImage: null,
                    afterImage: null,
                    timelineLabel: "Case slot 1",
                  },
                  {
                    id: "slot-2",
                    treatmentType: "FUE Hair Transplant",
                    graftCount: "[Graft count]",
                    patientLabel: null,
                    hairLossStage: "Norwood IV",
                    beforeImage: null,
                    duringImage: null,
                    afterImage: null,
                    timelineLabel: "Case slot 2",
                  },
                  {
                    id: "slot-3",
                    treatmentType: "Hair PRP Therapy",
                    graftCount: "[Sessions]",
                    patientLabel: null,
                    hairLossStage: "Ludwig II",
                    beforeImage: null,
                    duringImage: null,
                    afterImage: null,
                    timelineLabel: "Case slot 3",
                  },
                ]
            ).map((item) => (
              <article
                key={item.id}
                className="w-[85vw] max-w-[26rem] shrink-0 snap-start rounded-[var(--card-radius)] border border-line bg-cream p-3 md:w-auto md:max-w-none"
              >
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: t.results.before, url: item.beforeImage },
                    { label: t.results.during, url: item.duringImage },
                    { label: t.results.after, url: item.afterImage },
                  ].map((panel) =>
                    panel.url ? (
                      <div
                        key={panel.label}
                        className="relative aspect-[3/4] overflow-hidden rounded-[0.5rem] border border-line bg-surface"
                      >
                        <img
                          src={panel.url}
                          alt={`${item.treatmentType} ${panel.label}`}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-1.5 rounded-[0.25rem] bg-navy/85 px-1.5 py-0.5 text-[0.625rem] font-medium text-white">
                          {panel.label}
                        </span>
                      </div>
                    ) : (
                      <PhotoSkeleton
                        key={panel.label}
                        label={panel.label}
                        aspect="aspect-[3/4]"
                        className="rounded-[0.5rem] px-1 py-2"
                      />
                    ),
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div>
                    <h3 className="text-sm font-medium text-navy">{item.treatmentType}</h3>
                    <p className="text-xs text-ink-muted">{item.timelineLabel}</p>
                  </div>
                  {item.graftCount ? <span className="clinical-tag">{item.graftCount}</span> : null}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Doctor Authority Block */}
      <section className="bg-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 md:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="lg:col-span-5">
            <PhotoSkeleton
              icon="portrait"
              aspect="aspect-[4/5]"
              label="Doctor portrait slot"
              sublabel="Real clinic portrait (vertical 4:5)"
              className="rounded-[var(--panel-radius)]"
            />
          </div>
          <div className="space-y-5 lg:col-span-7">
            <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.doctor.title}</h2>
            <p className="max-w-[52ch] text-base text-ink-secondary">{t.doctor.subtitle}</p>
            <ul className="space-y-3">
              {t.doctor.checks.map((line) => (
                <li key={line} className="flex items-start gap-3 text-sm text-ink md:text-base">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-primary-strong">
                    <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                href="/about"
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-[1.35em] text-sm font-medium text-navy transition-colors hover:bg-cream-subtle"
              >
                {t.doctor.learnMore}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Our Treatments Grid */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 md:py-16 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold text-navy md:text-3xl">
                {t.treatments.title}
              </h2>
              <p className="text-sm text-ink-secondary md:text-base">{t.treatments.subtitle}</p>
            </div>
            <Link
              href="/treatments"
              className="touch-btn inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary-strong hover:text-primary-hover sm:self-auto"
            >
              {t.treatments.viewAll}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          {[
            { heading: t.treatments.transplantGroup, list: transplantServices },
            { heading: t.treatments.otherGroup, list: otherServices },
          ].map((group) =>
            group.list.length > 0 ? (
              <div key={group.heading} className="space-y-4">
                <h3 className="text-lg font-medium text-navy">{group.heading}</h3>
                <div className="snap-strip -mx-4 gap-4 px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3">
                  {group.list.map((service) => {
                    const title = lang === "bn" && service.nameBn ? service.nameBn : service.name;
                    const summary =
                      lang === "bn" && service.shortSummaryBn
                        ? service.shortSummaryBn
                        : service.shortSummary;
                    return (
                      <Link
                        key={service.id}
                        href={`/treatments/${service.slug}`}
                        className="group flex w-[78vw] max-w-[22rem] shrink-0 snap-start flex-col rounded-[var(--card-radius)] border border-line bg-cream p-4 transition-colors hover:border-line-strong md:w-auto md:max-w-none"
                      >
                        {service.coverImage ? (
                          <img
                            src={service.coverImage}
                            alt={title}
                            loading="lazy"
                            className="aspect-[16/10] w-full rounded-[0.5rem] border border-line object-cover"
                          />
                        ) : (
                          <PhotoSkeleton
                            label="Treatment photo slot"
                            aspect="aspect-[16/10]"
                            className="rounded-[0.5rem]"
                          />
                        )}
                        <div className="mt-4 flex flex-1 flex-col gap-2">
                          <h4 className="text-base font-medium text-navy">{title}</h4>
                          <p className="line-clamp-2 text-sm leading-relaxed text-ink-secondary">
                            {summary}
                          </p>
                          <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                            {service.priceRangeLabel ? (
                              <span className="font-mono text-xs tabular-nums text-ink-muted">
                                {service.priceRangeLabel}
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-strong">
                              {t.treatments.learnMore}
                              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null,
          )}
        </div>
      </section>

      {/* 7. Treatment Pricing & Cost Factors */}
      <section className="bg-cream">
        <div className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-12 md:py-16 lg:grid-cols-12 lg:px-8">
          <div className="space-y-3 lg:col-span-5">
            <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.cost.title}</h2>
            <p className="text-sm text-ink-secondary md:text-base">{t.cost.subtitle}</p>
            <div className="flex flex-col gap-3 pt-3 sm:flex-row">
              <Link
                href="/assessment"
                className="touch-btn inline-flex items-center justify-center rounded-[var(--btn-radius)] bg-primary-strong px-[1.25em] text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
              >
                {t.cost.estimateCta}
              </Link>
              <Link
                href="/treatments"
                className="touch-btn inline-flex items-center justify-center rounded-[var(--btn-radius)] border border-line-strong bg-surface px-[1.25em] text-sm font-medium text-navy transition-colors hover:bg-cream-subtle"
              >
                {t.cost.viewPricing}
              </Link>
            </div>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {t.cost.factors.map((factor, idx) => (
              <li
                key={factor}
                className="rounded-[var(--card-radius)] border border-line bg-surface p-5"
              >
                <span className="clinical-tag">0{idx + 1}</span>
                <p className="mt-3 text-sm leading-relaxed text-ink">{factor}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 8. Care Beyond Borders (NRB / Overseas Patients) */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 md:py-16 lg:px-8">
          <div className="grid items-center gap-6 rounded-[var(--panel-radius)] border border-line bg-cream p-6 md:p-10 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              <span className="clinical-tag">
                <Globe className="h-3.5 w-3.5 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
                {t.nrb.subtitle}
              </span>
              <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.nrb.title}</h2>
              <p className="max-w-[58ch] text-sm leading-relaxed text-ink-secondary md:text-base">
                {t.nrb.body}
              </p>
            </div>
            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <Link
                href="/assessment?nrb=1"
                className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-navy px-[1.35em] text-sm font-medium text-on-navy transition-colors hover:bg-navy-hover lg:w-auto"
              >
                {t.nrb.cta}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Patient Journey Video Showcase */}
      <section id="video-showcase" className="bg-cream">
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-12 md:py-16 lg:px-8">
          <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.video.title}</h2>
          <VideoShowcase />
        </div>
      </section>

      {/* 10. Two-Layer Patient Reviews (placeholder slots — zero invented quotes) */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 md:py-16 lg:px-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.reviews.title}</h2>
            <p className="max-w-[56ch] text-sm text-ink-secondary md:text-base">
              {t.reviews.subtitle}
            </p>
          </div>
          <div className="snap-strip -mx-4 gap-4 px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="flex w-[80vw] max-w-[22rem] shrink-0 snap-start flex-col justify-between rounded-[var(--card-radius)] border border-dashed border-skeleton-line bg-cream p-5 md:w-auto md:max-w-none"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-1 text-ink-muted" aria-hidden="true">
                    <Star className="h-4 w-4" strokeWidth={1.5} />
                    <span className="font-mono text-xs">{t.reviews.emptyTitle} {slot}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    {t.reviews.emptyBody}
                  </p>
                </div>
                <a
                  href={CLINIC.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-primary-strong hover:text-primary-hover"
                >
                  {t.reviews.googleCta}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. High-Contrast Dark Navy Call Banner */}
      <section className="bg-navy text-on-navy">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-12 md:flex-row md:items-center md:py-16 lg:px-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold md:text-3xl">{t.banner.title}</h2>
            <p className="text-sm text-white/80">
              {t.banner.hoursLabel}: <span className="font-mono tabular-nums">{CLINIC.hours}</span>
            </p>
            <a
              href={getTelHref()}
              className="inline-flex min-h-12 items-center gap-2 font-mono text-xl font-medium tabular-nums text-white hover:underline md:text-2xl"
            >
              <Phone className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              {CLINIC.phone}
            </a>
          </div>
          <Link
            href="/book"
            className="touch-btn inline-flex items-center justify-center rounded-[var(--btn-radius)] bg-primary-strong px-[1.5em] text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
          >
            {t.banner.cta}
          </Link>
        </div>
      </section>

      {/* 12. Awards & Recognition */}
      <section className="bg-cream">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 md:py-16 lg:px-8">
          <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.awards.title}</h2>
          <div className="snap-strip -mx-4 gap-4 px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {(awards.length > 0
              ? awards
              : [1, 2, 3].map((n) => ({
                  id: `award-slot-${n}`,
                  title: `${t.awards.emptyTitle} ${n}`,
                  organization: t.awards.emptyBody,
                  year: null,
                  imageUrl: null,
                }))
            ).map((award) => (
              <div
                key={award.id}
                className="w-[75vw] max-w-[20rem] shrink-0 snap-start rounded-[var(--card-radius)] border border-line bg-surface p-3 md:w-auto md:max-w-none"
              >
                {award.imageUrl ? (
                  <img
                    src={award.imageUrl}
                    alt={award.title}
                    loading="lazy"
                    className="aspect-[4/3] w-full rounded-[0.5rem] border border-line object-cover"
                  />
                ) : (
                  <PhotoSkeleton
                    icon="award"
                    label={t.awards.emptyTitle}
                    aspect="aspect-[4/3]"
                    className="rounded-[0.5rem]"
                  />
                )}
                <div className="mt-3 space-y-1 px-1">
                  <h3 className="text-sm font-medium text-navy">{award.title}</h3>
                  <p className="text-xs leading-relaxed text-ink-muted">{award.organization}</p>
                  {award.year ? (
                    <span className="clinical-tag mt-1">{award.year}</span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 13. Visit Our Clinic Strip */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 md:py-16 lg:px-8">
          <div className="grid gap-6 rounded-[var(--panel-radius)] border border-line bg-cream p-6 md:grid-cols-12 md:items-center md:p-8">
            <div className="space-y-2 md:col-span-7">
              <h2 className="text-2xl font-semibold text-navy">{t.visit.title}</h2>
              <p className="flex items-start gap-2 text-sm text-ink-secondary md:text-base">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
                {CLINIC.address}
              </p>
              <p className="flex items-center gap-2 text-sm text-ink-secondary">
                <Clock className="h-4 w-4 shrink-0 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
                <span className="tabular-nums">{CLINIC.hours}</span>
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row md:col-span-5 md:flex-col lg:flex-row">
              <a
                href={CLINIC.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-btn inline-flex flex-1 items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-navy px-4 text-sm font-medium text-on-navy transition-colors hover:bg-navy-hover"
              >
                <MapPin className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                {t.visit.directions}
              </a>
              <a
                href={getWhatsAppHref(waMsg)}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-btn inline-flex flex-1 items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-line-strong bg-surface px-4 text-sm font-medium text-navy transition-colors hover:bg-cream-subtle"
              >
                <MessageCircle className="h-4 w-4 text-success" strokeWidth={1.5} aria-hidden="true" />
                {t.visit.whatsapp}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 14. Bilingual FAQ Accordion */}
      <section className="bg-cream">
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 md:py-16 lg:px-8">
          <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.faq.title}</h2>
          <FaqAccordion items={t.faq.items} />
        </div>
      </section>

      {/* 15. Essential Hair Related Blogs */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 md:py-16 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="text-2xl font-semibold text-navy md:text-3xl">{t.blog.title}</h2>
            <Link
              href="/blog"
              className="touch-btn inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary-strong hover:text-primary-hover sm:self-auto"
            >
              {t.blog.viewAll}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          {posts.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-3">
              {posts.map((post) => {
                const title = lang === "bn" && post.titleBn ? post.titleBn : post.title;
                const excerpt = lang === "bn" && post.excerptBn ? post.excerptBn : post.excerpt;
                return (
                  <Link
                    key={post.id}
                    href={`/blog/${post.slug}`}
                    className="flex flex-col rounded-[var(--card-radius)] border border-line bg-cream p-4 transition-colors hover:border-line-strong"
                  >
                    {post.coverImage ? (
                      <img
                        src={post.coverImage}
                        alt={title}
                        loading="lazy"
                        className="aspect-[16/10] w-full rounded-[0.5rem] border border-line object-cover"
                      />
                    ) : (
                      <PhotoSkeleton
                        icon="article"
                        label="Article cover slot"
                        aspect="aspect-[16/10]"
                        className="rounded-[0.5rem]"
                      />
                    )}
                    <h3 className="mt-4 text-base font-medium text-navy">{title}</h3>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-secondary">{excerpt}</p>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[var(--card-radius)] border border-dashed border-skeleton-line bg-cream p-8 text-center">
              <p className="text-sm font-medium text-navy">{t.blog.emptyTitle}</p>
              <p className="mt-1 text-xs text-ink-secondary">{t.blog.emptyBody}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
