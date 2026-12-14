import type { IsoDate } from "./dates";
import { amountOn, dueOccurrences, type Frequency, type Price, type Rule } from "./recurring";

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
