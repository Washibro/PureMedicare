import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PhotoSkeleton } from "@/components/PhotoSkeleton";
import { getPublicServices } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Treatments",
};

export default async function TreatmentsPage() {
  const services = await getPublicServices();
  const groups = [
    {
      id: "hair-transplant",
      title: "Hair transplant procedures",
      items: services.filter((s) => s.category === "HAIR_TRANSPLANT"),
    },
    {
      id: "other-treatments",
      title: "Non-surgical scalp treatments",
      items: services.filter((s) => s.category === "OTHER_TREATMENT"),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 md:py-16 lg:px-8">
      <div className="max-w-[54ch] space-y-3">
        <span className="clinical-tag">Mirpur 2 clinic catalog</span>
        <h1 className="text-3xl font-semibold text-navy md:text-4xl">Treatments and pricing guide</h1>
        <p className="text-base text-ink-secondary">
          Indicative ranges only. Final graft counts and session schedules are confirmed after an in-clinic scalp evaluation.
        </p>
      </div>

      {groups.map((group) => (
        <section key={group.id} id={group.id} className="space-y-5 scroll-mt-20">
          <h2 className="text-2xl font-semibold text-navy">{group.title}</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {group.items.map((service) => (
              <Link
                key={service.id}
                href={`/treatments/${service.slug}`}
                className="flex flex-col rounded-[var(--card-radius)] border border-line bg-cream p-4 transition-colors hover:border-line-strong"
              >
                {service.coverImage ? (
                  <img
                    src={service.coverImage}
                    alt={service.name}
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
                <h3 className="mt-4 text-base font-medium text-navy">{service.name}</h3>
                {service.nameBn ? (
                  <p className="font-bn text-xs text-ink-muted">{service.nameBn}</p>
                ) : null}
                <p className="mt-2 line-clamp-2 text-sm text-ink-secondary">{service.shortSummary}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    {service.priceRangeLabel ?? "Consultation required"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-strong">
                    Details
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
