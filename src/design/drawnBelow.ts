/**
 * Colour pairs drawn below the WCAG bar for their kind (3:1 for icons and chart marks), built as drawn (the
 * board wins over DS7's rule, redesign spec order) and logged in decisions-for-david.md (Task 13). Each is tied
 * to the component that draws it: `drawn` is that mark's `data-drawn`. The token check (contrastPairs.test.ts)
 * and the dark audit (`npm run audit:contrast`) accept a listed pair only on that component, and nothing else
 * below the bar.
 */
export type Drawn = "category" | "progress-gradient" | "before-share" | "calendar-fill" | "trip-day-bar" | "split-bar";

export type DrawnBelow = { theme: "light" | "dark"; drawn: Drawn; fg: string; bg: string; boards: string[]; why: string };

export const drawnBelow: DrawnBelow[] = [
  { theme: "light", drawn: "category", fg: "--chart-5", bg: "--cat-tint-5", boards: ["B1", "B7e", "B8", "D1"], why: "Eating out's amber icon on its tint, 2.6:1" },
  { theme: "light", drawn: "category", fg: "--chart-5", bg: "--track", boards: ["D1", "D3"], why: "Eating out's amber bar on the track, 2.4:1" },
  { theme: "light", drawn: "category", fg: "--chart-5", bg: "--card", boards: ["B7e", "B8"], why: "Eating out's amber donut slice, 2.95:1" },
  { theme: "light", drawn: "progress-gradient", fg: "--bar-to", bg: "--track", boards: ["B1", "D1"], why: "the progress gradient's light end on the track, 2.8:1; its start is above 3:1" },
  { theme: "light", drawn: "calendar-fill", fg: "--accent-soft", bg: "--border-line", boards: ["B1", "B2", "B4"], why: "calendar day fills: brand soft on the cell's track" },
  { theme: "dark", drawn: "calendar-fill", fg: "--accent-soft", bg: "--border-line", boards: ["DK-B1", "DK-B1d", "DK-B1s"], why: "calendar day fills: brand soft on the cell's track, 2.0:1" },
  { theme: "light", drawn: "before-share", fg: "--accent-soft", bg: "--track", boards: ["DS3 two-tone bar (no screen uses it yet)"], why: "a two-tone bar's earlier share, brand soft on the track" },
  { theme: "dark", drawn: "before-share", fg: "--accent-soft", bg: "--track", boards: ["DS3 two-tone bar (no screen uses it yet)"], why: "a two-tone bar's earlier share" },
  { theme: "light", drawn: "trip-day-bar", fg: "--accent-banner-border", bg: "--card", boards: ["H4-2", "H3-5n"], why: "a trip's past day bars, 1.4:1" },
  { theme: "dark", drawn: "trip-day-bar", fg: "--accent-banner-border", bg: "--card", boards: ["DK-H4-2"], why: "a trip's past day bars, 1.8:1" },
  // How you paid (26 Dec): the split pair is picked to tell card from cash, colour blindness included; each part
  // has a swatch and its amount beside the bar, so a part may sit below 3:1 on the track or the card.
  { theme: "dark", drawn: "split-bar", fg: "--split-1", bg: "--track", boards: ["DK-H4-2"], why: "How you paid: the card share on the track, 2.6:1" },
  { theme: "light", drawn: "split-bar", fg: "--split-2", bg: "--track", boards: ["H3-5n", "H4-1", "H4-2", "H4-15"], why: "How you paid: the cash share on the track, 1.9:1" },
  { theme: "light", drawn: "split-bar", fg: "--split-2", bg: "--card", boards: ["H3-5n", "H4-1", "H4-2", "H4-15"], why: "How you paid: the cash swatch on the card, 2.35:1" },
];
