import type { Series } from "./series";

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

/** A category's icon colour, from the slot `categorySeries` gave it (R88). */
export function categoryInk(colour: Series): string {
  return inks[colour];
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
  other: "bg-card-raised",
};

/** A category's icon-circle tint: a wash of its colour, deep in dark mode because the dark series are lighter (R88). */
export function categoryTint(colour: Series): string {
  return tints[colour];
}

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

/** A category's solid colour, for the bar in its row (D1). */
export function categoryFill(colour: Series): string {
  return fills[colour];
}
