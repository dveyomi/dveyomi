import type { Series } from "@/components/ui/series";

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
