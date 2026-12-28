/**
 * The decisions of 28 Dec for values on the canvas boards that aren't in the design system
 * (docs/design/audit/2026-12-28-off-system-values.md). The converter applies them only when asked to tidy
 * (`npm run canvas:convert -- <in> <out> --tidy`); without it, it swaps exact matches alone. Anything not
 * listed here (the yellow notes, the phone keyboard, a design system board's swatches) stays as typed.
 */
import type { Theme } from "./canvasConvert";

/** In-between spacing moves onto the scale 2, 4, 8, 12, 16… (a: 6→8, 10→12, 14→16, 3→2, 5→4, 18→16, 22→24). */
export const SPACE_TIDY: Record<string, string> = { "6": "8", "10": "12", "14": "16", "3": "2", "5": "4", "18": "16", "22": "24" };

/** Text sizes follow the app (g): sheet titles and flags at 18 are 20; the category letter at 30 is 28. */
export const TEXT_TIDY: Record<string, string> = { "18": "title", "30": "ring" };

/** Colours from earlier palettes, a shade off a token (c), the old lime note (d), the dark surface (e). */
const COLOUR_TIDY: Record<Theme, Record<string, string>> = {
  light: {
    "#E3F3EC": "positive-tint", "#E3F2EC": "positive-tint", "#1E7F5C": "positive-fg", "#2E7D32": "positive-fg",
    "#9A6B00": "warning-fg", "#5C4A00": "warning-fg", "#5C4A12": "warning-fg", "#FBEFD6": "warning-tint",
    "#9AA5F0": "split-2", "#9B8CF0": "accent-2", "#E1EEF6": "cat-tint-1", "#E2E9FA": "cat-tint-1", "#EDE4FA": "cat-tint-2",
    "#DCEFF6": "cat-tint-3", "#DDF1F1": "cat-tint-3", "#F9E1EC": "cat-tint-4", "#F9E6EC": "cat-tint-4", "#F8E6F0": "cat-tint-4",
    "#E8F3DC": "cat-tint-6", "#2A6F97": "sky-ink", "#D9D9D5": "border-line", "#EEEFF6": "card-raised", "#E8ECFB": "accent-tint",
    "#3E8FD6": "chart-1", "#C9577A": "chart-4", "#B7791F": "chart-5", "#5D6B82": "chart-8",
    "#DCEFA0": "accent-banner-border", "#2E3B00": "accent-tint-ink",
  },
  dark: { "#353642": "card-raised", "#8B7BEA": "bar-to", "#6BB0DA": "chart-1", "#6FB2EE": "chart-1" },
};

/** Shadows (f): the + button's glow, the nav and every menu take the app's floating shadow; small lifts the pill's. */
const SHADOW_TIDY: Record<Theme, Record<string, string>> = {
  light: {
    "0 6px 18px rgb(74,91,217,0.35)": "shadow-float",
    "0 4px 20px rgb(30,31,43,0.12)": "shadow-float",
    "0 6px 20px rgb(30,31,43,0.18)": "shadow-float",
    "0 8px 30px rgb(30,31,43,0.18)": "shadow-float",
    "0 12px 32px rgb(30,31,43,0.22)": "shadow-float",
    "0 8px 24px rgb(30,31,43,0.18)": "shadow-float",
    "0 4px 16px rgb(30,31,43,0.18)": "shadow-float",
    "0 1px 3px rgb(0,0,0,0.2)": "shadow-pill",
    "0 1px 3px rgb(11,11,12,0.14)": "shadow-pill",
    "0 1px 4px rgb(30,31,43,0.2)": "shadow-pill",
  },
  dark: {
    "0 1px 2px rgb(0,0,0,0.24),0 4px 16px rgb(0,0,0,0.2)": "shadow-card",
    "0 4px 20px rgb(0,0,0,0.48)": "shadow-float",
    "0 8px 24px rgb(0,0,0,0.6)": "shadow-float",
    "0 8px 30px rgb(0,0,0,0.6)": "shadow-float",
    "0 4px 16px rgb(0,0,0,0.6)": "shadow-float",
    "0 1px 3px rgb(0,0,0,0.56)": "shadow-pill",
  },
};

export const colourTidy = (theme: Theme, hex: string): string | undefined => COLOUR_TIDY[theme][hex.toUpperCase()];
/** The token for a board's shadow, compared however both are written (`normalise` is the converter's). */
export const shadowTidy = (theme: Theme, value: string, normalise: (v: string) => string): string | undefined =>
  Object.entries(SHADOW_TIDY[theme]).find(([k]) => normalise(k) === normalise(value))?.[1];

/** Corners (b): a thin bar's 2 px is a pill; a chart bar's top (3/1, 4/2 or 6/3) is the 4 px bar corner. */
export function radiusTidy(value: string): string | undefined {
  if (value === "2px") return "var(--radius-pill)";
  const bar = value.match(/^(\d+)px \1px (\d+)px \2px$/);
  if (bar && Number(bar[1]) >= 3 && Number(bar[1]) <= 6) return "var(--radius-bar) var(--radius-bar) 0 0";
  return undefined;
}
