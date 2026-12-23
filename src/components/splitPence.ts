/** D9d and F6 split a total by amounts or percentages the same way. */

/** A share as it's typed: "20", "12.5%", ".5" or a trailing "12."; never money. */
const SHARE = /^\s*(\d*\.?\d*)\s*%?\s*$/;

/**
 * Each row's pence: typed amounts, or percentages of the total. In percentage mode a row in `kept` is an
 * amount kept as typed when the split was switched (F6, D9d), and counts as itself; every other text is read
 * as a share only. Each share is rounded down to the penny, then, only when the shares and the kept amounts
 * make exactly the total, the pennies still missing go one each to the shares with the largest remainders
 * (so 20/30/50 of £333.33 is £66.67, £100.00 and £166.66).
 */
export function toPence(
  keys: string[],
  texts: Record<string, string>,
  mode: "amount" | "percent",
  totalPence: number,
  parse: (t: string) => number | null,
  kept: Record<string, number> = {},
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
  let keptSum = 0;
  for (const k of keys) {
    if (k in kept) {
      out[k] = kept[k];
      keptSum += kept[k];
      continue;
    }
    const match = SHARE.exec(texts[k] ?? "");
    const t = match ? match[1] : null;
    const v = t === null ? NaN : t === "" ? 0 : Number(t);
    if (!Number.isFinite(v) || v < 0) out[k] = null;
    else pct[k] = v;
  }
  const exact = Object.entries(pct).map(([k, p]) => ({ k, raw: (totalPence * p) / 100 }));
  const floors = exact.map((e) => ({ ...e, pence: Math.floor(e.raw) }));
  const exactSum = keptSum + exact.reduce((a, b) => a + b.raw, 0);
  let spare = Math.abs(exactSum - totalPence) < 1e-6 ? totalPence - keptSum - floors.reduce((a, b) => a + b.pence, 0) : 0;
  for (const f of floors.toSorted((a, b) => b.raw - Math.floor(b.raw) - (a.raw - Math.floor(a.raw)))) {
    if (spare <= 0) break;
    f.pence += 1;
    spare -= 1;
  }
  for (const f of floors) out[f.k] = f.pence;
  return out;
}

/** The kept amounts without `key`, once its share is picked or typed. */
export function withoutKey(kept: Record<string, number> | undefined, key: string): Record<string, number> | undefined {
  if (!kept || !(key in kept)) return kept;
  const { [key]: _gone, ...rest } = kept;
  void _gone;
  return rest;
}
