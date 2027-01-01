"use client";

import { useState } from "react";
import { PhotoSkeleton } from "./PhotoSkeleton";
import { useLanguage } from "./LanguageProvider";

// Optional YouTube IDs can be passed when verified clinic videos are ready.
const VIDEOS: { id: "result" | "journey"; youtubeId: string | null }[] = [
  { id: "result", youtubeId: null },
  { id: "journey", youtubeId: null },
];

export function VideoShowcase() {
  const { t } = useLanguage();
  const [active, setActive] = useState<"result" | "journey">("result");
  const current = VIDEOS.find((v) => v.id === active) ?? VIDEOS[0]!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t.video.title}>
        {VIDEOS.map((item) => {
          const selected = item.id === active;
          const label = item.id === "result" ? t.video.resultTab : t.video.journeyTab;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(item.id)}
              className={`touch-btn rounded-[var(--btn-radius)] border px-4 text-sm font-medium transition-colors ${
                selected
                  ? "border-navy bg-navy text-on-navy"
                  : "border-line-strong bg-surface text-navy hover:bg-cream"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {current.youtubeId ? (
        <div className="aspect-video w-full overflow-hidden rounded-[var(--panel-radius)] border border-line bg-navy">
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${current.youtubeId}`}
            title={current.id === "result" ? t.video.resultTab : t.video.journeyTab}
            loading="lazy"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <PhotoSkeleton
          icon="video"
          aspect="aspect-video"
          label={t.video.slotTitle}
          sublabel={t.video.slotBody}
          className="rounded-[var(--panel-radius)]"
        />
      )}
    </div>
  );
}
