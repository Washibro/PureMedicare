import Link from "next/link";
import { Calendar, Check } from "lucide-react";
import { PhotoSkeleton } from "@/components/PhotoSkeleton";
import { CLINIC } from "@/lib/clinic";
import { getPublishedAwards } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About Us",
};

export default async function AboutPage() {
  const awards = await getPublishedAwards();

  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-10 md:py-16 lg:px-8">
      <div className="grid items-center gap-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <PhotoSkeleton
            icon="portrait"
            aspect="aspect-[4/5]"
            label="Doctor portrait slot"
            sublabel="Replace with verified physician photo"
            className="rounded-[var(--panel-radius)]"
          />
        </div>
        <div className="space-y-4 md:col-span-7">
          <span className="clinical-tag">{CLINIC.name} · Mirpur 2</span>
          <h1 className="text-3xl font-semibold text-navy">Doctor profile and clinic standards</h1>
          <p className="text-base leading-relaxed text-ink-secondary">
            Verified physician credentials, postgraduate fellowships, and clinical practice history will be added here prior to public launch.
          </p>
          <ul className="space-y-2.5 text-sm text-ink">
            {[
              "[Doctor Name], [Degrees & Registration Number]",
              "Structured sterile workflow for transplant and PRP procedures",
              "Private patient record tracking via QR code and 4-digit phone verification",
              `Single chamber at ${CLINIC.address}`,
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" strokeWidth={1.75} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/book"
            className="touch-btn mt-2 inline-flex items-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
          >
            <Calendar className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Book consultation
          </Link>
        </div>
      </div>

      <section className="space-y-5">
        <h2 className="text-2xl font-semibold text-navy">Awards and recognition</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(awards.length > 0
            ? awards
            : [1, 2, 3].map((n) => ({
                id: `about-award-${n}`,
                title: `Recognition slot ${n}`,
                organization: "Managed in dashboard CMS",
                year: null,
                imageUrl: null,
              }))
          ).map((award) => (
            <div
              key={award.id}
              className="rounded-[var(--card-radius)] border border-line bg-cream p-3"
            >
              {award.imageUrl ? (
                <img
                  src={award.imageUrl}
                  alt={award.title}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-[0.5rem] border border-line object-cover"
                />
              ) : (
                <PhotoSkeleton icon="award" label="Certificate slot" aspect="aspect-[4/3]" />
              )}
              <h3 className="mt-3 text-sm font-medium text-navy">{award.title}</h3>
              <p className="mt-1 text-xs text-ink-secondary">{award.organization}</p>
              {award.year ? <span className="clinical-tag mt-2">{award.year}</span> : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
