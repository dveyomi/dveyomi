/**
 * What a trip cost or an expense is, by its name (or its category's): travel (flights, trains, ferries),
 * a stay, or null for anything else. A booked cost only links an expense of the same kind (FX3).
 */
export function costKind(name: string): "travel" | "stay" | null {
  const n = name.toLowerCase();
  if (/flight|plane|fly|train|ferry|bus|機票|航班|火車|高鐵/.test(n)) return "travel";
  if (/stay|hotel|hostel|airbnb|ryokan|room|apartment|住|飯店|旅館|民宿/.test(n)) return "stay";
  return null;
}
