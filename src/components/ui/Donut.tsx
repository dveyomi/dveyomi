"use client";

import { useI18n } from "@/i18n/client";
import type { ReactNode } from "react";
import { sharePercent, sumPence } from "@/lib/calc";

import type { Series } from "./series";

export { SERIES, type Series } from "./series";

export type DonutSlice = {
  key: string;
  label: string;
  pence: number;
  /** Whole-percent share, as worked out in src/lib/calc. */
  percent: number;
  series: Series;
};

const strokes: Record<Series, string> = {
  1: "stroke-chart-1",
  2: "stroke-chart-2",
  3: "stroke-chart-3",
  4: "stroke-chart-4",
  5: "stroke-chart-5",
  6: "stroke-chart-6",
  7: "stroke-chart-7",
  8: "stroke-chart-8",
  other: "stroke-chart-other",
};
const fills: Record<Series, string> = {
  1: "bg-chart-1",
  2: "bg-chart-2",
  3: "bg-chart-3",
  4: "bg-chart-4",
  5: "bg-chart-5",
  6: "bg-chart-6",
  7: "bg-chart-7",
  8: "bg-chart-8",
  other: "bg-chart-other",
};

/** Gap between touching slices, in hundredths of the ring (about 2px at the drawn size). */
const GAP = 0.8;
/** A focused slice: radius and width so it runs from the same inner edge (34) out to 49. */
const FOCUS_R = 41.5;
const FOCUS_W = 15;

type DonutProps = {
  /** Names the chart and its table alternative, e.g. "Spending by category". */
  label: string;
  /** Largest first; each slice takes its own series slot. */
  slices: DonutSlice[];
  /** The headline in the hole, e.g. the total. */
  children?: ReactNode;
  /** The focused slice's key: it draws thicker and the others fade. */
  selected?: string | null;
  /** Tapping a slice. Screens pair this with tappable legend rows, the way to reach it without a pointer. */
  onSelect?: (key: string) => void;
};

/**
 * A part-to-whole ring for a few categories (fold the tail into "other"
 * first). The drawing is decorative for assistive tech: a visually hidden
 * table carries every slice's name, amount and share, and screens pair it
 * with a visible legend (SeriesSwatch rows) so colour is never the only cue.
 */
export function Donut({ label, slices, children, selected = null, onSelect }: DonutProps) {
  const { fmt, m } = useI18n();
  const total = sumPence(slices.map((s) => s.pence));
  const gap = slices.length > 1 ? GAP : 0;
  let start = 0;

  return (
    <figure className="relative mx-auto aspect-square w-full max-w-56">
      {/* Pointer only; keyboard and screen-reader users focus a category from the screen's list. */}
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx={50} cy={50} r={40} fill="none" strokeWidth={12} className="stroke-card-raised" />
        {total > 0
          ? slices.map((s) => {
              const share = sharePercent(s.pence, total);
              const drawn = Math.max(share - gap, 0.3);
              const offset = -start;
              start += share;
              const on = selected === s.key;
              const faded = selected !== null && !on;
              return (
                <circle
                  key={s.key}
                  data-slice={s.key}
                  data-selected={on || undefined}
                  cx={50}
                  cy={50}
                  // Focused: thicker outwards only, so the hole (inner edge 34) keeps its size.
                  r={on ? FOCUS_R : 40}
                  fill="none"
                  strokeWidth={on ? FOCUS_W : 12}
                  pathLength={100}
                  strokeDasharray={`${drawn} ${100 - drawn}`}
                  strokeDashoffset={offset}
                  onClick={onSelect ? () => onSelect(s.key) : undefined}
                  className={`${strokes[s.series]} transition-opacity ${faded ? "opacity-25" : ""} ${onSelect ? "cursor-pointer" : ""}`}
                >
                  <title>{`${s.label}: ${fmt.money(s.pence)} (${s.percent}%)`}</title>
                </circle>
              );
            })
          : null}
      </svg>
      {/*
        The hole: the ring's inner edge is at 34 of 50, so the hole spans the middle
        68%. Inset by a fifth (60% wide) leaves a gap to the ring, and @container lets
        Money size="fit" shrink a long total to this width instead of the screen's.
      */}
      <div
        data-donut-hole
        className="@container absolute inset-1/5 flex flex-col items-center justify-center gap-0.5 text-center"
      >
        {children}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">{m.ui.donutCategory}</th>
            <th scope="col">{m.ui.donutAmount}</th>
            <th scope="col">{m.ui.donutShare}</th>
          </tr>
        </thead>
        <tbody>
          {slices.map((s) => (
            <tr key={s.key}>
              <th scope="row">{s.label}</th>
              <td>{fmt.money(s.pence)}</td>
              <td>{s.percent}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

const tints: Record<Series, string> = {
  1: "bg-chart-1/15",
  2: "bg-chart-2/15",
  3: "bg-chart-3/15",
  4: "bg-chart-4/15",
  5: "bg-chart-5/15",
  6: "bg-chart-6/15",
  7: "bg-chart-7/15",
  8: "bg-chart-8/15",
  other: "bg-chart-other/30",
};

/** A pale wash of a series, behind a category's icon. */
export function seriesTint(series: Series): string {
  return tints[series];
}

const inks: Record<Series, string> = {
  1: "text-chart-1",
  2: "text-chart-2",
  3: "text-chart-3",
  4: "text-chart-4",
  5: "text-chart-5",
  6: "text-chart-6",
  7: "text-chart-7",
  8: "text-chart-8",
  other: "text-muted",
};

/** The text colour class for a series: a category's icon on its tint. */
export function seriesInk(series: Series): string {
  return inks[series];
}

/** The background class for a series, for fills such as a bar or a tinted icon circle. */
export function seriesFill(series: Series): string {
  return fills[series];
}

/** The colour key for one slice, beside its name in a legend or list row. */
export function SeriesSwatch({ series }: { series: Series }) {
  return <span aria-hidden="true" className={`inline-block size-3 shrink-0 rounded-pill ${fills[series]}`} />;
}
