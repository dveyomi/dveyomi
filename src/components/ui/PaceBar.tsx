"use client";

import { drawnPercent } from "./percent";

type PaceBarProps = {
  /** How much of the budget is spent, 0–100. */
  percent: number;
  /** Where "today" sits: the share of the period that has passed, 0–100. */
  markerPercent: number;
  /** "over" fills the bar in danger, whatever the percent. */
  state: "normal" | "over";
  /** Accessible name. */
  label: string;
  /** Spoken value, e.g. "£779.71 under pace". */
  valueText?: string;
};

/**
 * Spending against time: a bar of what is spent with a marker for today. Staying left of
 * the marker means spending slower than the days pass. The fill grows in with a small bounce.
 */
export function PaceBar({ percent, markerPercent, state, label, valueText }: PaceBarProps) {
  const drawn = drawnPercent(percent, state);
  const marker = Math.min(100, Math.max(0, markerPercent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={drawn}
      aria-valuetext={valueText}
      className="relative h-2.5 w-full rounded-pill bg-card-raised"
    >
      <div
        data-fill
        className={`h-full rounded-pill animate-grow motion-reduce:animate-none ${
          state === "over" ? "bg-danger-fg" : "bg-linear-to-r from-accent-fg to-accent-2"
        }`}
        style={{ width: `${drawn}%` }}
      />
      <div
        data-marker
        aria-hidden="true"
        className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-pill bg-text"
        style={{ left: `${marker}%` }}
      />
    </div>
  );
}
