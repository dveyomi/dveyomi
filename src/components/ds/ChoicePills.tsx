"use client";

import { focusRing } from "./focus";
import { hitArea } from "./hitArea";

type Props<T extends string> = {
  /** Names the group for screen readers ("Share for Investment"). */
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

/**
 * F6's share pills: a row of equal 36 pills, 6 apart, Control edge, 14/500; the picked one brand tint with a
 * 1.5 brand edge and brand ink. Each has a 44 tap area.
 */
export function ChoicePills<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1.5">
      {options.map((o) => {
        const picked = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={picked}
            onClick={() => onChange(o.value)}
            className={`${hitArea} flex h-9 min-w-0 flex-1 items-center justify-center rounded-pill text-label font-medium tabular-nums ${
              picked ? "border-selected border-accent-fg bg-accent-tint text-accent-tint-ink" : "border border-border-control bg-card text-text"
            } ${focusRing}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
