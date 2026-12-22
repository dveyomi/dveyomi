import { daysBetween, type IsoDate } from "./dates";
import { amountOn, dueOccurrences, nameKey, type Frequency, type Price, type Rule } from "./recurring";

/** A recurring payment, as much of it as "what is due" needs. */
export type DueRule = { id: string; name: string; categoryId: string; frequency: Frequency; rule: Rule; prices: Price[] };

/** One payment due on one date, at that date's price. */
export type DueItem = { ruleId: string; name: string; categoryId: string; frequency: Frequency; date: IsoDate; pence: number };

/**
 * Every payment due from `from` to `to` (both included), by date then name.
 * Pauses, skipped dates and end dates are honoured by dueOccurrences; `logged`
 * holds `${ruleId}|${date}` for occurrences already added as expenses.
 */
export function dueBetween(rules: DueRule[], from: IsoDate, to: IsoDate, logged: ReadonlySet<string>): DueItem[] {
  const items: DueItem[] = [];
  for (const r of rules) {
    for (const date of dueOccurrences(r.rule, from, to)) {
      if (logged.has(`${r.id}|${date}`)) continue;
      items.push({ ruleId: r.id, name: r.name, categoryId: r.categoryId, frequency: r.frequency, date, pence: amountOn(r.prices, date) });
    }
  }
  return items.sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name) : a.date < b.date ? -1 : 1));
}

/** What is left to pay: the total, how many, and the last date (null with none). */
export function leftToPay(items: DueItem[]): { totalPence: number; count: number; lastDate: IsoDate | null } {
  return {
    totalPence: items.reduce((sum, i) => sum + i.pence, 0),
    count: items.length,
    lastDate: items.reduce<IsoDate | null>((last, i) => (last === null || i.date > last ? i.date : last), null),
  };
}

/** The amount due on each day, for the calendar. */
export function dueByDay(items: DueItem[]): Map<IsoDate, number> {
  const days = new Map<IsoDate, number>();
  for (const i of items) days.set(i.date, (days.get(i.date) ?? 0) + i.pence);
  return days;
}

/** How far a manual expense's date may be from a payment's due date and still be that payment (R133). */
export const MATCH_DAYS = 2;

/**
 * The recurring payment a manual expense is (C2n, R133): the same name (case and spacing aside), an amount
 * within 10% of the payment's, due within 2 days either side of the expense's date. Of several, the nearest
 * date. Null when none is, or the amount isn't known yet.
 */
export function matchingPayment(entry: { name: string; amountPence: number | null; date: IsoDate }, due: readonly DueItem[]): DueItem | null {
  const key = nameKey(entry.name);
  const amount = entry.amountPence;
  if (!key || amount === null || !Number.isFinite(amount)) return null;
  let best: DueItem | null = null;
  for (const d of due) {
    const gap = Math.abs(daysBetween(entry.date, d.date));
    if (nameKey(d.name) !== key || gap > MATCH_DAYS || Math.abs(amount - d.pence) * 10 > d.pence) continue;
    if (!best || gap < Math.abs(daysBetween(entry.date, best.date))) best = d;
  }
  return best;
}
