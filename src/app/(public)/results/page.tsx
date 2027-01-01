import { ResultsFilterView } from "@/components/ResultsFilterView";
import { getPublishedCases } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Results",
};

export default async function ResultsPage() {
  const cases = await getPublishedCases();

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 md:py-16 lg:px-8">
      <div className="max-w-[54ch] space-y-3">
        <span className="clinical-tag">Signed patient consent required</span>
        <h1 className="text-3xl font-semibold text-navy md:text-4xl">Patient results gallery</h1>
        <p className="text-base text-ink-secondary">
          Compare three-stage progress cards and interactive before-and-after views. Unapproved drafts stay hidden until signed consent is verified in the clinic dashboard.
        </p>
      </div>

      <ResultsFilterView cases={cases} />
    </div>
  );
}
