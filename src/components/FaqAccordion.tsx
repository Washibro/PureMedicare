"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export interface FaqEntry {
  q: string;
  a: string;
}

export function FaqAccordion({ items }: { items: readonly FaqEntry[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-line rounded-[var(--card-radius)] border border-line bg-surface">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="touch-btn flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-navy transition-colors hover:bg-cream/70 md:text-base"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${
                  isOpen ? "rotate-180" : ""
                }`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
            {isOpen ? (
              <div className="px-5 pb-5 text-sm leading-relaxed text-ink-secondary">
                {item.a}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
