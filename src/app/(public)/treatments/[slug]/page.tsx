import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, RotateCcw } from "lucide-react";
import { FaqAccordion } from "@/components/FaqAccordion";
import { PhotoSkeleton } from "@/components/PhotoSkeleton";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function TreatmentDetailPage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const service = await prisma.service.findFirst({
    where: { slug, isPublic: true },
  });
  if (!service) notFound();

  const rawFaqs = Array.isArray(service.faqs) ? service.faqs : [];
  const faqs = rawFaqs
    .map((item) => {
      const f = (item ?? {}) as Record<string, unknown>;
      return {
        q: String(f.question ?? ""),
        a: String(f.answer ?? ""),
      };
    })
    .filter((f) => f.q && f.a);

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 md:py-16 lg:px-8">
      <Link
        href="/treatments"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-navy"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        All treatments
      </Link>

      <div className="space-y-4">
        <span className="clinical-tag">
          {service.category === "HAIR_TRANSPLANT" ? "Hair transplant" : "Other treatment"}
        </span>
        <h1 className="text-3xl font-semibold text-navy md:text-4xl">{service.name}</h1>
        {service.nameBn ? (
          <p className="font-bn text-lg text-ink-secondary">{service.nameBn}</p>
        ) : null}
      </div>

      {service.coverImage ? (
        <img
          src={service.coverImage}
          alt={service.name}
          className="aspect-[16/9] w-full rounded-[var(--panel-radius)] border border-line object-cover"
        />
      ) : (
        <PhotoSkeleton
          label={`${service.name} photograph slot`}
          aspect="aspect-[16/9]"
          className="rounded-[var(--panel-radius)]"
        />
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--card-radius)] border border-line bg-cream p-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Clock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Typical duration
          </div>
          <p className="mt-2 font-mono text-base font-medium tabular-nums text-navy">
            {service.durationMinutes} min
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-line bg-cream p-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Typical recovery
          </div>
          <p className="mt-2 text-base font-medium text-navy">
            {service.recoveryTime ?? "Doctor review"}
          </p>
        </div>
        <div className="rounded-[var(--card-radius)] border border-line bg-cream p-4">
          <div className="text-xs text-ink-muted">Indicative pricing</div>
          <p className="mt-2 font-mono text-sm font-medium tabular-nums text-navy">
            {service.priceRangeLabel ?? "Consultation required"}
          </p>
        </div>
      </div>

      <div className="space-y-4 rounded-[var(--card-radius)] border border-line bg-surface p-6">
        <p className="text-base leading-relaxed text-ink">{service.description}</p>
        {service.descriptionBn ? (
          <p className="border-t border-line pt-4 font-bn text-base leading-relaxed text-ink-secondary">
            {service.descriptionBn}
          </p>
        ) : null}
      </div>

      {faqs.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-navy">Common questions</h2>
          <FaqAccordion items={faqs} />
        </section>
      ) : null}

      <div className="flex flex-col gap-3 rounded-[var(--card-radius)] border border-line bg-cream p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-base font-medium text-navy">Ready for an in-person scalp review</p>
          <p className="text-sm text-ink-secondary">Pick an open slot at our Mirpur 2 chamber.</p>
        </div>
        <Link
          href={`/book?service=${encodeURIComponent(service.slug)}`}
          className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-primary-strong px-5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
        >
          <Calendar className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Book consultation
        </Link>
      </div>
    </div>
  );
}
