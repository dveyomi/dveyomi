"use client";

import { useI18n } from "@/i18n/client";
import type { CSSProperties } from "react";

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
};

/**
 * Display size, or less: the container's width shared between the characters, at 0.6em each (a
 * little over a tabular digit, 0.55em, so an amount never quite fills the box: in a ring's round
 * hole, a full-width line's corners would poke past the edge).
 */
const fitTo = (text: string, cap = "--text-display"): CSSProperties => ({
  fontSize: `min(var(${cap}), calc(100cqi / ${(text.length * 0.6).toFixed(2)}))`,
});

export function Money({ pence, tone = "auto", size = "inherit" }: MoneyProps) {
  const { fmt } = useI18n();
  const danger = tone === "auto" && pence < 0;
  const text = fmt.money(pence);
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
