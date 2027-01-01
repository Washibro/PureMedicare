"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PhotoSkeleton } from "./PhotoSkeleton";

interface BeforeAfterSliderProps {
  beforeImage: string | null;
  afterImage: string | null;
  treatmentLabel: string;
  timelineLabel: string;
}

// Accessible drag + range + button comparison slider. Uses calm skeletons when images are null.
export function BeforeAfterSlider({
  beforeImage,
  afterImage,
  treatmentLabel,
  timelineLabel,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);

  if (!beforeImage || !afterImage) {
    return (
      <div className="grid grid-cols-2 gap-3 rounded-[var(--card-radius)] border border-line bg-surface p-3">
        <PhotoSkeleton label="Before photo slot" aspect="aspect-[4/5]" sublabel={treatmentLabel} />
        <PhotoSkeleton label="After photo slot" aspect="aspect-[4/5]" sublabel={timelineLabel} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--card-radius)] border border-line bg-cream">
        <img
          src={afterImage}
          alt={`${treatmentLabel} after (${timelineLabel})`}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={beforeImage}
            alt={`${treatmentLabel} before`}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-[2px] bg-surface shadow-sm"
          style={{ left: `${position}%` }}
        >
          <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-surface text-navy shadow-sm">
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <ChevronRight className="h-3.5 w-3.5 -ml-1" strokeWidth={1.75} />
          </div>
        </div>

        <span className="clinical-tag pointer-events-none absolute left-3 top-3">Before</span>
        <span className="clinical-tag pointer-events-none absolute right-3 top-3">After</span>

        <input
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label={`Compare before and after for ${treatmentLabel}`}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setPosition(100)}
          className="min-h-10 rounded-[var(--btn-radius)] border border-line bg-surface px-3 text-xs font-medium text-navy transition-colors hover:bg-cream"
        >
          Show before
        </button>
        <span className="font-mono text-xs tabular-nums text-ink-muted">{position}%</span>
        <button
          type="button"
          onClick={() => setPosition(0)}
          className="min-h-10 rounded-[var(--btn-radius)] border border-line bg-surface px-3 text-xs font-medium text-navy transition-colors hover:bg-cream"
        >
          Show after
        </button>
      </div>
    </div>
  );
}
