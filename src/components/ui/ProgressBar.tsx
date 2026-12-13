"use client";

import { useI18n } from "@/i18n/client";
import { seriesFill, type Series } from "./Donut";
import { drawnPercent } from "./percent";

type ProgressBarProps = {
  percent: number;
  /** "over" draws the bar full in danger, whatever the percent. */
  state: "normal" | "over";
  /** Accessible name, e.g. the category. */
  label: string;
  /** A category's colour for the fill; the accent when left out. */
  series?: Series;
  /** Layout only. */
  className?: string;
};

export function ProgressBar({ percent, state, label, series, className = "" }: ProgressBarProps) {
  const { m } = useI18n();
  const drawn = drawnPercent(percent, state);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={drawn}
      aria-valuetext={state === "over" ? m.ui.overBudget : undefined}
      className={`h-2 w-full overflow-hidden rounded-pill bg-card-raised ${className}`}
    >
      <div
        className={`h-full rounded-pill transition-[width] duration-300 ${state === "over" ? "bg-danger-fg" : series ? seriesFill(series) : "bg-accent-fg"}`}
        style={{ width: `${drawn}%` }}
      />
    </div>
  );
}
