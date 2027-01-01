import { BookingForm } from "@/components/BookingForm";
import { CLINIC } from "@/lib/clinic";
import { getPublicServices } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Book Appointment",
};

export default async function BookPage(context: {
  searchParams: Promise<{ service?: string }>;
}) {
  const sp = await context.searchParams;
  const services = await getPublicServices();

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 md:py-16 lg:px-8">
      <div className="space-y-2">
        <span className="clinical-tag">{CLINIC.address}</span>
        <h1 className="text-3xl font-semibold text-navy">Book an appointment</h1>
        <p className="text-sm text-ink-secondary md:text-base">
          Choose your treatment, pick a date, and reserve an open time slot ({CLINIC.hours}).
        </p>
      </div>

      <BookingForm
        services={services.map((s) => ({
          slug: s.slug,
          name: s.name,
          nameBn: s.nameBn,
          priceRangeLabel: s.priceRangeLabel,
        }))}
        defaultServiceSlug={sp.service}
      />
    </div>
  );
}
