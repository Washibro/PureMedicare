"use client";

import { useState } from "react";
import { BeforeAfterSlider } from "./BeforeAfterSlider";
import type { PublicCaseCard } from "./HomeView";
import { PhotoSkeleton } from "./PhotoSkeleton";

export function ResultsFilterView({ cases }: { cases: PublicCaseCard[] }) {
  const categories = ["All", ...Array.from(new Set(cases.map((c) => c.treatmentType)))];
  const [selected, setSelected] = useState("All");
  const filtered =
    selected === "All" ? cases : cases.filter((c) => c.treatmentType === selected);

  if (cases.length === 0) {
    return (
      <div className="space-y-6">
        <div className="rounded-[var(--card-radius)] border border-dashed border-skeleton-line bg-cream p-6">
          <p className="text-sm font-medium text-navy">No published case photos yet</p>
          <p className="mt-1 text-sm text-ink-secondary">
            Below is the layout preview using skeleton slots until consented photographs are uploaded through the dashboard CMS.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-[var(--card-radius)] border border-line bg-cream p-4">
            <h2 className="text-base font-medium text-navy">Interactive before and after slider</h2>
            <BeforeAfterSlider
              beforeImage={null}
              afterImage={null}
              treatmentLabel="Sapphire FUE"
              timelineLabel="After 6 Months"
            />
          </div>

          <div className="space-y-3 rounded-[var(--card-radius)] border border-line bg-cream p-4">
            <h2 className="text-base font-medium text-navy">Three-stage case card</h2>
            <div className="grid grid-cols-3 gap-2">
              <PhotoSkeleton label="Before" aspect="aspect-[3/4]" />
              <PhotoSkeleton label="During" aspect="aspect-[3/4]" />
              <PhotoSkeleton label="After" aspect="aspect-[3/4]" />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-ink-secondary">Sample slot preview</span>
              <span className="clinical-tag">Norwood III</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelected(cat)}
            className={`min-h-10 rounded-[var(--btn-radius)] border px-4 text-sm font-medium transition-colors ${
              selected === cat
                ? "border-navy bg-navy text-on-navy"
                : "border-line-strong bg-surface text-navy hover:bg-cream"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="space-y-4 rounded-[var(--card-radius)] border border-line bg-cream p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-navy">{item.treatmentType}</h2>
                <p className="text-xs text-ink-muted">{item.timelineLabel}</p>
              </div>
              <div className="flex gap-2">
                {item.hairLossStage ? <span className="clinical-tag">{item.hairLossStage}</span> : null}
                {item.graftCount ? <span className="clinical-tag">{item.graftCount}</span> : null}
              </div>
            </div>

            <BeforeAfterSlider
              beforeImage={item.beforeImage}
              afterImage={item.afterImage}
              treatmentLabel={item.treatmentType}
              timelineLabel={item.timelineLabel}
            />

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Before", src: item.beforeImage },
                { label: "During", src: item.duringImage },
                { label: "After", src: item.afterImage },
              ].map((panel) =>
                panel.src ? (
                  <img
                    key={panel.label}
                    src={panel.src}
                    alt={`${item.treatmentType} ${panel.label}`}
                    loading="lazy"
                    className="aspect-[3/4] w-full rounded-[0.5rem] border border-line object-cover"
                  />
                ) : (
                  <PhotoSkeleton key={panel.label} label={panel.label} aspect="aspect-[3/4]" />
                ),
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
