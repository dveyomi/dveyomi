/** D9d and F6 split a total by amounts or percentages the same way. */

/** Each row's pence: typed amounts, or percentages of the total (the last rounding goes to the largest share). */
export function toPence(
  keys: string[],
  texts: Record<string, string>,
  mode: "amount" | "percent",
  totalPence: number,
  parse: (t: string) => number | null,
): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  if (mode === "amount") {
    for (const k of keys) {
      const v = parse(texts[k] ?? "");
      out[k] = v === null || v < 0 ? null : v;
    }
    return out;
  }
  const pct: Record<string, number> = {};
  for (const k of keys) {
    const t = (texts[k] ?? "").trim().replace("%", "");
    const v = t === "" ? 0 : Number(t);
    if (!Number.isFinite(v) || v < 0) out[k] = null;
    else pct[k] = v;
  }
  const exact = Object.entries(pct).map(([k, p]) => ({
    k,
    raw: (totalPence * p) / 100,
  }));
  const floors = exact.map((e) => ({ ...e, pence: Math.floor(e.raw) }));
  const sumPct = Object.values(pct).reduce((a, b) => a + b, 0);
  let spare =
    Math.abs(sumPct - 100) < 1e-9
      ? totalPence - floors.reduce((a, b) => a + b.pence, 0)
      : 0;
  for (const f of floors.toSorted(
    (a, b) => b.raw - Math.floor(b.raw) - (a.raw - Math.floor(a.raw)),
  )) {
    if (spare <= 0) break;
    f.pence += 1;
    spare -= 1;
  }
  for (const f of floors) out[f.k] = f.pence;
  return out;
}
