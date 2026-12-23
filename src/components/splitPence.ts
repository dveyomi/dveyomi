/** D9d and F6 split a total by amounts or percentages the same way. */

/** A text in percentage mode that is a bare number ("20" or "20%") is a share; anything else (an amount kept as
 * typed, "£100.00") counts as that amount. */
const isShare = (t: string) => /^\s*\d+(\.\d+)?\s*%?\s*$/.test(t) || t.trim() === "";

/**
 * Each row's pence: typed amounts, or percentages of the total. Each share is rounded down to the penny, then,
 * only when the shares and any kept amounts make exactly the total, the pennies still missing go one each to
 * the shares with the largest remainders (so 20/30/50 of £333.33 is £66.67, £100.00 and £166.66).
 */
export function toPence(
  keys: string[],
  texts: Record<string, string>,
  mode: "amount" | "percent",
  totalPence: number,
  parse: (t: string) => number | null,
): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  const amount = (k: string) => {
    const v = parse(texts[k] ?? "");
    return v === null || v < 0 ? null : v;
  };
  if (mode === "amount") {
    for (const k of keys) out[k] = amount(k);
    return out;
  }
  const pct: Record<string, number> = {};
  let kept = 0;
  for (const k of keys) {
    const text = texts[k] ?? "";
    if (!isShare(text)) {
      out[k] = amount(k);
      kept += out[k] ?? 0;
      continue;
    }
    const t = text.trim().replace("%", "");
    const v = t === "" ? 0 : Number(t);
    if (!Number.isFinite(v) || v < 0) out[k] = null;
    else pct[k] = v;
  }
  const exact = Object.entries(pct).map(([k, p]) => ({ k, raw: (totalPence * p) / 100 }));
  const floors = exact.map((e) => ({ ...e, pence: Math.floor(e.raw) }));
  const exactSum = kept + exact.reduce((a, b) => a + b.raw, 0);
  let spare = Math.abs(exactSum - totalPence) < 1e-6 ? totalPence - kept - floors.reduce((a, b) => a + b.pence, 0) : 0;
  for (const f of floors.toSorted((a, b) => b.raw - Math.floor(b.raw) - (a.raw - Math.floor(a.raw)))) {
    if (spare <= 0) break;
    f.pence += 1;
    spare -= 1;
  }
  for (const f of floors) out[f.k] = f.pence;
  return out;
}
