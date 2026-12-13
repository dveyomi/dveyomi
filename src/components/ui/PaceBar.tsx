"use client";

import { drawnPercent } from "./percent";

type PaceBarProps = {
  /** How much of the budget is spent, 0–100. */
  percent: number;
  /** Where "today" sits: the share of the period that has passed, 0–100. */
  markerPercent: number;
  /** "over" fills the bar in danger on a pale danger track, whatever the percent. */
  state: "normal" | "over";
  /** Accessible name. */
  label: string;
  /** Spoken value, e.g. "£779.71 under pace". */
  valueText?: string;
  /** Shown above the marker, e.g. "Today". */
  markerLabel?: string;
  /** Shown under each end of the bar, e.g. the period's first and last day. */
  startLabel?: string;
  endLabel?: string;
};

/**
 * Spending against time: a bar of what is spent with a marker for today. Staying left of
 * the marker means spending slower than the days pass. The fill grows in with a small bounce.
 */
export function PaceBar({ percent, markerPercent, state, label, valueText, markerLabel, startLabel, endLabel }: PaceBarProps) {
  const drawn = drawnPercent(percent, state);
  const marker = Math.min(100, Math.max(0, markerPercent));
  return (
    <div className="flex flex-col">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={drawn}
        aria-valuetext={valueText}
        className={`relative h-4 w-full ${markerLabel ? "mt-6" : ""}`}
      >
        {markerLabel ? (
          <span
            aria-hidden="true"
            className="absolute -top-6 -translate-x-1/2 text-micro font-semibold whitespace-nowrap text-text"
            style={{ left: `${marker}%` }}
          >
            {markerLabel}
          </span>
        ) : null}
        <div className={`absolute inset-0 overflow-hidden rounded-pill ${state === "over" ? "bg-danger/15" : "bg-track"}`}>
          <div
            data-fill
            className={`h-full rounded-pill animate-grow motion-reduce:animate-none ${
              state === "over" ? "bg-danger-fg" : "bg-linear-to-r from-bar-from to-bar-to"
            }`}
            style={{ width: `${drawn}%` }}
          />
        </div>
        <div
          data-marker
          aria-hidden="true"
          className="absolute -top-1.25 h-6.5 w-0.75 -translate-x-1/2 rounded-sm bg-text ring-2 ring-card"
          style={{ left: `${marker}%` }}
        />
      </div>
      {startLabel || endLabel ? (
        <div aria-hidden="true" className="mt-2 flex justify-between text-micro text-muted">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </div>
      ) : null}
    </div>
  );
}
