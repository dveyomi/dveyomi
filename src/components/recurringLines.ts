import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { dueOccurrences, type IsoDate } from "@/lib/calc";
import type { RecurringItem } from "@/lib/data/recurring";

export type GroupKey = "monthly" | "payingOff" | "annually" | "weekly" | "fortnightly" | "quarterly" | "paused";
const ORDER: GroupKey[] = ["monthly", "payingOff", "annually", "weekly", "fortnightly", "quarterly", "paused"];

function groupOf(r: RecurringItem): GroupKey {
  if (r.status.kind === "paused") return "paused";
  if (r.rule.endDate) return "payingOff";
  return r.frequency;
}

/** The All tab's groups (E2): Every month, Paying off (any end date), Every year, the other frequencies, Paused last; largest first in each. */
export function groupRules(rules: RecurringItem[], today: IsoDate) {
  const live = rules.filter((r) => !(r.status.kind === "ends" && (r.status.on < today || !r.nextDue)));
  // Largest first within a group (E2).
  const byAmount = live.toSorted((a, b) => b.currentPence - a.currentPence);
  return ORDER.map((key) => ({ key, rules: byAmount.filter((r) => groupOf(r) === key) })).filter((g) => g.rules.length > 0);
}

/** "2 of 4 left" for a payment with an end date, counting from `from`; null without one. */
export function instalments(r: RecurringItem, from: IsoDate, m: Messages): string | null {
  if (!r.rule.endDate) return null;
  const total = dueOccurrences(r.rule, r.rule.anchorDate, r.rule.endDate).length;
  const left = dueOccurrences(r.rule, from, r.rule.endDate).length;
  return m.recurring.upcoming.instalmentsLeft(left, total);
}

/** "23 Nov", or "1 Jan 2027" in another year. */
export const nearDate = (fmt: Format, d: IsoDate, today: IsoDate) => (d.slice(0, 4) === today.slice(0, 4) ? fmt.dayMonth(d) : fmt.dayMonthYear(d));

/** An All row's detail (E2): "18th · Wants", "23rd · 2 of 4 left", "14 Mar · Wants", "Paused until 5 Feb", "Next 23 Nov · Wants". */
export function scheduleLine(r: RecurringItem, key: GroupKey, m: Messages, fmt: Format, today: IsoDate): string {
  const u = m.recurring.upcoming;
  const kind = m.kinds.plural[r.categoryKind];
  if (key === "paused" && r.status.kind === "paused") return u.pausedSince(nearDate(fmt, r.status.until, today));
  const day = u.dayOfMonth(Number(r.rule.anchorDate.slice(8)));
  if (key === "payingOff") {
    const left = instalments(r, today, m);
    return r.frequency === "monthly" && left ? `${day} · ${left}` : (left ?? kind);
  }
  if (key === "monthly") return `${day} · ${kind}`;
  if (key === "annually") return `${nearDate(fmt, r.rule.anchorDate, r.rule.anchorDate)} · ${kind}`;
  return r.nextDue ? `${m.recurring.next(nearDate(fmt, r.nextDue, today))} · ${kind}` : kind;
}

/** Still going: active, or ending with a payment still to come. */
function live(r: RecurringItem): boolean {
  if (r.status.kind !== "active" && r.status.kind !== "ends") return false;
  return !(r.status.kind === "ends" && !r.nextDue);
}

/** What the live payments cost a month (weekly ×52/12, fortnightly ×26/12, quarterly ÷3) and a year (the yearly ones), as the All footer says. */
export function monthlyAndYearly(rules: RecurringItem[]): { monthPence: number; yearPence: number } {
  let month = 0;
  let year = 0;
  for (const r of rules) {
    if (!live(r)) continue;
    const p = r.currentPence;
    if (r.frequency === "annually") year += p;
    else month += r.frequency === "weekly" ? (p * 52) / 12 : r.frequency === "fortnightly" ? (p * 26) / 12 : r.frequency === "quarterly" ? p / 3 : p;
  }
  return { monthPence: Math.round(month), yearPence: year };
}

/** A group's total on All: what its rows cost each time (none for Paused). */
export function groupTotal(key: GroupKey, rules: RecurringItem[]): number | undefined {
  if (key === "paused") return undefined;
  return rules.reduce((sum, r) => sum + r.currentPence, 0);
}
