"use client";

import { useLayoutEffect, useRef } from "react";
import { categoryFill } from "./categoryInk";
import { changedFrom, playOnce } from "./lastSeen";
import type { Series } from "./series";

export type ProgressBarProps = {
  valuePercent: number;
  /** 8 in summary cards, 6 in rows, 3 on calendar cells (R86). */
  size: "summary" | "row" | "calendar";
  /** Amber when spending fast, red when over; the default is the periwinkle gradient. */
  tone?: "default" | "fast" | "over" | "needs" | "wants" | "plain";
  /** A category's own colour, for its row (D1). Fast and over still win. */
  colour?: Series;
  /** Two-tone "before → after": the earlier share, in brand soft, behind the fill. */
  beforePercent?: number;
  /** Needs and wants (B7a): where the guide's share sits, a 2 Ink marker standing 4 out of the bar. */
  guidePercent?: number;
  /** Names this bar ("row:<budget>:<category>"), so it slides when it isn't where you last saw it (R147). Without it, it never moves. */
  remember?: string;
};

const heights = { summary: "h-bar", row: "h-bar-row", calendar: "h-bar-cal" };

const clamp = (n: number) => Math.min(100, Math.max(0, n));

function fillClass(tone: ProgressBarProps["tone"], colour: Series | undefined): string {
  if (tone === "over") return "bg-danger-fg";
  if (tone === "fast") return "bg-warning-fg";
  if (tone === "needs") return "bg-bar-from";
  if (tone === "wants") return "bg-bar-to";
  // D8's split (R124): neutral, one brand fill: money not in a category isn't a problem.
  if (tone === "plain") return "bg-bar-from";
  if (colour !== undefined) return categoryFill(colour);
  return "bg-linear-to-r from-bar-from to-bar-to";
}

/** Which drawn mark the fill is (src/design/drawnBelow.ts): a category's colour, or the default gradient. */
function drawnAs(tone: ProgressBarProps["tone"], colour: Series | undefined): string | undefined {
  if (tone === "over" || tone === "fast" || tone === "needs" || tone === "wants" || tone === "plain") return undefined;
  return colour !== undefined ? "category" : "progress-gradient";
}

/**
 * DS3 Progress bar on the soft track. It only draws: the words beside it carry the meaning, so it is
 * hidden from screen readers (status is never colour alone, R87).
 */
export function ProgressBar({ valuePercent, size, tone = "default", colour, beforePercent, guidePercent, remember }: ProgressBarProps) {
  const fill = useRef<HTMLSpanElement>(null);
  const width = `${clamp(valuePercent)}%`;
  useLayoutEffect(() => {
    if (remember === undefined || !fill.current) return;
    const was = changedFrom(`bar:${remember}`, width);
    if (was === undefined) return;
    fill.current.style.setProperty("--bar-from", was);
    playOnce(fill.current, "animate-bar-move");
  }, [remember, width]);
  const bar = (
    <span data-progress aria-hidden="true" className={`relative block w-full overflow-hidden rounded-pill bg-track ${heights[size]}`}>
      {beforePercent !== undefined ? (
        <span data-before data-drawn="before-share" className="absolute inset-y-0 left-0 bg-accent-soft" style={{ width: `${clamp(beforePercent)}%` }} />
      ) : null}
      <span
        ref={fill}
        data-fill
        data-drawn={drawnAs(tone, colour)}
        className={`absolute inset-y-0 left-0 rounded-pill motion-reduce:animate-none ${fillClass(tone, colour)}`}
        style={{ width }}
      />
    </span>
  );
  if (guidePercent === undefined) return bar;
  return (
    <span aria-hidden="true" className="relative block w-full">
      {bar}
      <span data-guide className="absolute -inset-y-1 w-0.5 bg-text" style={{ left: `${clamp(guidePercent)}%` }} />
    </span>
  );
}
