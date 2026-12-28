"use client";

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { fitTwoLines, GUESS_ROOM, guessWidth } from "./twoLines";

type Props = {
  /** In order; `keep` is one that must show (chosen or suggested). */
  pills: { id: string; name: string; keep: boolean; pill: ReactNode }[];
  /** Always shown, at the end: "More". */
  last: ReactNode;
  lastName: string;
};

/** The first paint's answer, from the names alone; measuring corrects it before you see a change made in the app. */
function guess(pills: Props["pills"], lastName: string): Set<string> {
  const fit = fitTwoLines({ widths: pills.map((p) => guessWidth(p.name)), last: guessWidth(lastName), room: GUESS_ROOM, gap: 8, keep: pills.flatMap((p, i) => (p.keep ? [i] : [])) });
  return new Set(fit.map((i) => pills[i].id));
}

/**
 * Category pills on two lines at most, with More at the end (R43). Those that don't fit are left to More. It is worked out
 * again when the pills or the width change, not when one is tapped, so a tap never moves them. Goes inside a wrapping flex row.
 */
export function TwoLinePills({ pills, last, lastName }: Props) {
  const marker = useRef<HTMLSpanElement>(null);
  const latest = useRef(pills);
  const [shown, setShown] = useState(() => guess(pills, lastName));
  const ids = pills.map((p) => p.id).join();
  useLayoutEffect(() => {
    latest.current = pills;
  });

  useLayoutEffect(() => {
    const row = marker.current?.parentElement;
    if (!row) return;
    const measure = () => {
      const now = latest.current;
      const widths = [...row.querySelectorAll<HTMLElement>(":scope > [data-pill]")].map((el) => el.offsetWidth);
      const end = widths.pop() ?? 0;
      const fit = fitTwoLines({ widths, last: end, room: row.clientWidth, gap: parseFloat(getComputedStyle(row).columnGap) || 0, keep: now.flatMap((p, i) => (p.keep ? [i] : [])) });
      setShown(new Set(fit.map((i) => now[i]?.id)));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [ids]);

  return (
    <Fragment>
      <span ref={marker} hidden />
      {pills.map((p) => (
        // One that doesn't fit stays out of sight, so it can still be measured.
        <span key={p.id} data-pill className={`flex max-w-full ${!shown.has(p.id) ? "invisible absolute" : ""}`}>
          {p.pill}
        </span>
      ))}
      <span data-pill className="flex max-w-full">
        {last}
      </span>
    </Fragment>
  );
}
