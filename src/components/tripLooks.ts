import type { IconName, Series } from "@/components/ds";
import { costKind } from "@/lib/calc";

/** A known cost's circle (H3-5, H4-2): flights and travel sky with a plane, a stay pink with a bed, else a receipt. */
export function costLook(name: string): { icon: IconName; tone: Series | "sky" } {
  const kind = costKind(name);
  if (kind === "travel") return { icon: "plane", tone: "sky" };
  if (kind === "stay") return { icon: "bed", tone: 4 };
  return { icon: "receipt", tone: 8 };
}

/** Whole percent, rounded ("· 93%", "· 103%"). */
export const percentOf = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
