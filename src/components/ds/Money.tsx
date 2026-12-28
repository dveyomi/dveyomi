"use client";

import { useI18n } from "@/i18n/client";
import type { CSSProperties } from "react";
import { FadingAmount } from "./FadingAmount";
import { Skeleton } from "./Skeleton";

const sizes = {
  inherit: "",
  display: "text-display font-semibold tracking-tight",
  /** Left to spend: large pounds with smaller pence after them. */
  hero: "text-hero font-bold tracking-tight",
  title: "text-title font-semibold",
  /** 34, the amount on every card (R83). */
  card: "text-amount-card font-semibold tracking-tight",
  body: "text-body",
  caption: "text-caption",
  /** Display size, made smaller for longer amounts so it fits the nearest `@container` (e.g. a chart's centre). */
  fit: "font-semibold tracking-tight leading-(--leading-display)",
  /** Title size, or less, fitted the same way (a focused slice in the ring's centre). */
  fitTitle: "font-bold tracking-tight leading-tight",
  /** The ring's total (28), or less, fitted the same way (B7a). */
  fitRing: "font-semibold tracking-tight leading-(--leading-display)",
} as const;

type MoneyProps = {
  pence: number;
  /** "auto" shows negatives in danger; "neutral" inherits the surrounding colour. */
  tone?: "auto" | "neutral";
  size?: keyof typeof sizes;
  /**
   * The starts-short roll (R113, ST1d): the amount it rolls from. Only the digits that change roll down,
   * lined up from the right by place value, left to right 60 ms apart after a 0.3 s pause, while the
   * number is amber, then it fades back to ink. One per-digit layout before, during and after, so
   * nothing shifts. Screen readers get the amount as text. Reduced motion: the amount at once.
   */
  rollFrom?: number;
  /** Names this amount, so a new value fades in over the one you last saw (R149). Not with `rollFrom`, which has its own way in. */
  remember?: string;
};

/**
 * Display size, or less: the container's width shared between the characters, at 0.6em each (a
 * little over a tabular digit, 0.55em, so an amount never quite fills the box: in a ring's round
 * hole, a full-width line's corners would poke past the edge).
 */
const fitTo = (text: string, cap = "--text-display"): CSSProperties => ({
  fontSize: `min(var(${cap}), calc(100cqi / ${(text.length * 0.6).toFixed(2)}))`,
});

export function Money({ pence, tone = "auto", size = "inherit", rollFrom, remember }: MoneyProps) {
  const { fmt } = useI18n();
  const danger = tone === "auto" && pence < 0;
  const text = fmt.money(pence);
  if (rollFrom !== undefined) return <Roll from={fmt.money(rollFrom)} to={text} className={sizes[size]} />;
  if (remember !== undefined) return <FadingAmount text={text} remember={remember} className={`${sizes[size]} ${danger ? "text-danger-fg" : ""}`} />;
  if (size === "hero") {
    const dot = text.search(/[.,]\d{2}$/);
    return (
      <span className={`tabular-nums whitespace-nowrap ${sizes.hero} ${danger ? "text-danger-fg" : ""}`}>
        {dot > 0 ? (
          <>
            {text.slice(0, dot)}
            <span className="text-hero-cents">{text.slice(dot)}</span>
          </>
        ) : (
          text
        )}
      </span>
    );
  }
  return (
    <span
      className={`tabular-nums whitespace-nowrap ${sizes[size]} ${danger ? "text-danger-fg" : ""}`}
      style={size === "fit" ? fitTo(text) : size === "fitTitle" ? fitTo(text, "--text-title") : size === "fitRing" ? fitTo(text, "--text-ring") : undefined}
    >
      {text}
    </span>
  );
}

/** A card's amount while it loads: a shape in a line of the amount's own height, so nothing under it moves (R111). */
export function CardAmountRoom() {
  return (
    <span className={`flex items-center ${sizes.card}`}>
      {"\u00a0"}
      <Skeleton shape="block" width="w-30" height="h-7" radius="field" />
    </span>
  );
}

/** The roll's delay for the nth changed digit, from the tokens (R113). */
const rollDelay = (n: number) => `calc(var(--delay-short-roll) + ${n} * var(--stagger-short-roll))`;
/** When the roll has landed: for what comes after it ("−£84.20", R113). */
export const rollEnd = (changed: number) => `calc(var(--delay-short-roll) + var(--motion-short-roll) + ${ Math.max(0, changed - 1) } * var(--stagger-short-roll))`;

/** How many characters change between two amounts, lined up from the right. */
export function rolledDigits(from: string, to: string): number {
  let n = 0;
  for (let i = 1; i <= Math.max(from.length, to.length); i++) if (from.at(-i) !== to.at(-i)) n++;
  return n;
}

function Roll({ from, to, className }: { from: string; to: string; className: string }) {
  // Lined up from the right by place value: index i counts from the end.
  const chars = [...to].map((c, k) => ({ c, was: from[from.length - to.length + k] as string | undefined }));
  // Characters only the longer old amount has (the "£1" of £1,020.00 → £980.00) keep their place and fade out.
  const gone = [...from.slice(0, Math.max(0, from.length - to.length))];
  let changed = 0;
  return (
    <span className={`tabular-nums whitespace-nowrap ${className}`}>
      <span className="sr-only">{to}</span>
      <span aria-hidden="true" data-roll className="inline-flex animate-short-ink motion-reduce:animate-none">
        {gone.map((c, k) => (
          <span key={`gone-${k}`} data-gone className="animate-short-fade-out motion-reduce:invisible motion-reduce:animate-none" style={{ animationDelay: rollDelay(k) }}>
            {c}
          </span>
        ))}
        {chars.map(({ c, was }, k) => {
          if (was === c) return <span key={k}>{c}</span>;
          const delay = rollDelay(gone.length + changed++);
          // A digit the old amount didn't have fades in; a changed one rolls down from the old digit.
          if (was === undefined || !/\d/.test(was) || !/\d/.test(c)) {
            return (
              <span key={k} className="animate-short-fade motion-reduce:animate-none" style={{ animationDelay: delay }}>
                {c}
              </span>
            );
          }
          return (
            <span key={k} className="inline-block h-lh overflow-hidden">
              <span data-rolling className="flex flex-col animate-short-roll motion-reduce:animate-none" style={{ animationDelay: delay }}>
                <span>{c}</span>
                <span>{was}</span>
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
