import type { IsoDate } from "./dates";

/**
 * Cash pots (spec 2026-12-11). The database prices a cash expense
 * (private.price_cash in migration 0016); this is the same calculation, for
 * the expense form's preview only. Amounts are hundredths: local in the
 * withdrawal's currency, home in the user's.
 */

/** A withdrawal and what is left of it. */
export type CashSource = {
  id: string;
  date: IsoDate;
  /** When it was recorded: orders withdrawals on the same day. */
  createdAt: string;
  localAmount: number;
  homeAmount: number;
  leftLocal: number;
  leftHome: number;
};

export type CashPart = { withdrawalId: string; local: number; home: number };

/** `round(take × home ÷ local)`, half up, exact for any size (as SQL's numeric round). */
function priceOf(take: number, home: number, local: number): number {
  const num = BigInt(2) * BigInt(take) * BigInt(home) + BigInt(local);
  return Number(num / (BigInt(2) * BigInt(local)));
}

/**
 * Takes `local` from the withdrawals that have cash left, oldest first (date,
 * then when recorded), each part at its own withdrawal's rate. The part that
 * empties a withdrawal takes exactly its home left, so a used-up withdrawal
 * adds up to what the bank charged. The total is at least 1. `short` is how
 * much more cash would be needed.
 */
export function allocateCash(sources: CashSource[], local: number): { parts: CashPart[]; home: number } | { short: number } {
  const ordered = sources
    .filter((s) => s.leftLocal > 0)
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1));
  const parts: CashPart[] = [];
  let need = local;
  for (const s of ordered) {
    if (need <= 0) break;
    const take = Math.min(need, s.leftLocal);
    const home = take === s.leftLocal ? s.leftHome : priceOf(take, s.homeAmount, s.localAmount);
    parts.push({ withdrawalId: s.id, local: take, home });
    need -= take;
  }
  if (need > 0) return { short: need };
  return { parts, home: Math.max(1, parts.reduce((sum, p) => sum + p.home, 0)) };
}

/** The rate as local units per one home unit, to 2 decimals: 5,000 THB for £110 is "45.45". */
export function rateText(local: number, home: number): string {
  const hundredths = Number((BigInt(local) * BigInt(200) + BigInt(home)) / (BigInt(2) * BigInt(home)));
  return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, "0")}`;
}
