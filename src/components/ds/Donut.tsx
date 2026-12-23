"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { sharePercent, sumPence } from "@/lib/calc";
import type { Series } from "./series";

export type DonutSlice = { key: string; label: string; pence: number; /** Whole-percent share, from calc. */ percent: number; series: Series };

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

/** The gap between touching slices, in hundredths of the ring (B7a: 0.9). */
const GAP = 0.9;

type Props = {
  /** Names the chart's table alternative ("Spending by category"). */
  label: string;
  /** Largest first, the tail already folded into "other". */
  slices: DonutSlice[];
  /** In the hole: the total, or the focused category. */
  children?: ReactNode;
  selected?: string | null;
  /** A tap on a slice; the list under the ring is the keyboard and screen-reader way to do the same. */
  onSelect?: (key: string) => void;
};

/**
 * The spending ring (B7a, B8, B11): 236 across, 24 thick on r96, a slice per category in its own colour.
 * The focused one grows to 32 on r100 and the rest fade to 25%. The drawing is hidden from screen readers;
 * a table carries each slice's name, amount and share.
 */
export function Donut({ label, slices, children, selected = null, onSelect }: Props) {
  const { fmt, m } = useI18n();
  const total = sumPence(slices.map((s) => s.pence));
  const gap = slices.length > 1 ? GAP : 0;
  let start = 0;
  return (
    <figure className="relative mx-auto size-59 shrink-0">
      <svg viewBox="0 0 236 236" className="size-full -rotate-90" aria-hidden="true">
        <circle data-track cx={118} cy={118} r={96} fill="none" strokeWidth={24} className="stroke-track" />
        {total > 0
          ? slices.map((s) => {
              const len = sharePercent(s.pence, total);
              const drawn = Math.max(len - gap, 0.3);
              const offset = -start;
              start += len;
              const on = s.key === selected;
              return (
                <circle
                  key={s.key}
                  data-slice={s.key}
                  data-drawn="category"
                  data-faded={selected && !on ? "" : undefined}
                  cx={118}
                  cy={118}
                  r={on ? 100 : 96}
                  fill="none"
                  strokeWidth={on ? 32 : 24}
                  pathLength={100}
                  strokeDasharray={`${drawn} ${100 - drawn}`}
                  strokeDashoffset={offset}
                  onClick={onSelect ? () => onSelect(s.key) : undefined}
                  className={`${strokes[s.series]} transition-all duration-200 motion-reduce:transition-none ${onSelect ? "cursor-pointer" : ""} ${selected && !on ? "opacity-25" : ""}`}
                />
              );
            })
          : null}
      </svg>
      <div data-donut-centre className="@container absolute inset-12 flex flex-col items-center justify-center gap-0.5 overflow-hidden text-center">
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
