/**
 * Colour pairs a board draws below the WCAG bar for its kind (3:1 for icons and chart marks), built as drawn
 * (the board wins over DS7's rule, redesign spec order) and logged in decisions-for-david.md (Task 13). The
 * token check (contrastPairs.test.ts) and the dark audit (`npm run audit:contrast`) both accept these and
 * nothing else, so a new pair below the bar fails.
 */
export type DrawnBelow = { theme: "light" | "dark"; fg: string; bg: string; why: string };

export const drawnBelow: DrawnBelow[] = [
  { theme: "light", fg: "--chart-5", bg: "--cat-tint-5", why: "Eating out's amber icon on its tint, 2.6:1, as the light boards draw it" },
  { theme: "light", fg: "--chart-5", bg: "--track", why: "Eating out's amber bar on the track (D1), 2.4:1, as the light boards draw it" },
  { theme: "light", fg: "--chart-5", bg: "--card", why: "Eating out's amber donut slice (B7), 2.95:1, as the light boards draw it" },
  { theme: "light", fg: "--bar-to", bg: "--track", why: "the progress gradient's light end on the track (DS3), 2.8:1, as drawn; its start is above 3:1" },
  { theme: "light", fg: "--accent-soft", bg: "--border-line", why: "calendar day fills (B1): brand soft on the cell's track, as drawn" },
  { theme: "dark", fg: "--accent-soft", bg: "--border-line", why: "calendar day fills (DK-B1): brand soft on the cell's track, 2.0:1, as drawn" },
  { theme: "light", fg: "--accent-soft", bg: "--track", why: "a two-tone bar's earlier share (DS3), brand soft on the track, as drawn" },
  { theme: "dark", fg: "--accent-soft", bg: "--track", why: "a two-tone bar's earlier share (DS3), as drawn" },
  { theme: "light", fg: "--accent-banner-border", bg: "--card", why: "a trip's past day bars (H4-2), as drawn" },
  { theme: "dark", fg: "--accent-banner-border", bg: "--card", why: "a trip's past day bars (DK-H4-2), 1.8:1, as drawn" },
];
