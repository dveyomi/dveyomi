import type { IconName, Series } from "@/components/ds";

/** A known cost's circle (H3-5, H4-2): flights and travel sky with a plane, a stay pink with a bed, else a receipt. */
export function costLook(name: string): { icon: IconName; tone: Series | "sky" } {
  const n = name.toLowerCase();
  if (/flight|plane|fly|train|ferry|bus|機票|航班|火車|高鐵/.test(n)) return { icon: "plane", tone: "sky" };
  if (/stay|hotel|hostel|airbnb|ryokan|room|apartment|住|飯店|旅館|民宿/.test(n)) return { icon: "bed", tone: 4 };
  return { icon: "receipt", tone: 8 };
}

/** Whole percent, rounded ("· 93%", "· 103%"). */
export const percentOf = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
