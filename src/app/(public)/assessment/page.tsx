import { AssessmentWizard } from "@/components/AssessmentWizard";

export const metadata = {
  title: "Scalp Assessment",
};

export default async function AssessmentPage(context: {
  searchParams: Promise<{ nrb?: string }>;
}) {
  const sp = await context.searchParams;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 md:py-16 lg:px-8">
      <div className="space-y-2">
        <span className="clinical-tag">3-step private review</span>
        <h1 className="text-3xl font-semibold text-navy">Scalp assessment and graft estimator</h1>
        <p className="text-sm text-ink-secondary md:text-base">
          Select your hair loss pattern, optionally attach private scalp photos, and receive an initial treatment range.
        </p>
      </div>

      <AssessmentWizard defaultNrb={sp.nrb === "1"} />
    </div>
  );
}
