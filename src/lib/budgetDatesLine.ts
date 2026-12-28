import { addDays, budgetPeriodContaining, periodContaining, type BankHoliday, type IsoDate, type PaySettings, type StoredPeriod } from "@/lib/calc";
import { paydayMove, type PaydayMove } from "@/lib/calc/payday";

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/**
 * I6's line: when the next budget starts under the settings being edited, and why its start and its end
 * aren't on the usual day. Stored budgets keep their dates, so "next" is the one after the budget today
 * is in, fitted around them as the app will make it (budgetPeriodContaining).
 */
export function nextBudgetLine(
  today: IsoDate,
  pay: PaySettings,
  holidays: readonly BankHoliday[],
  stored: readonly StoredPeriod[],
): { start: IsoDate; end: IsoDate; nextStart: IsoDate; startMove: PaydayMove | null; endMove: PaydayMove | null } {
  const paydays = { pay, holidays, stored };
  const current = budgetPeriodContaining(today, paydays);
  const next = budgetPeriodContaining(current.nextStart, paydays);
  return {
    start: next.start,
    end: next.end,
    nextStart: next.nextStart,
    startMove: paydayMove(next.start, pay, holidays),
    endMove: paydayMove(next.nextStart, pay, holidays),
  };
}

/** The usual paydays from `today` on, before any move: a day of the month (with its own months), or every 28 days. */
function nominalPaydays(today: IsoDate, pay: PaySettings): IsoDate[] {
  if (pay.schedule === "last_working_day") return [];
  if (pay.schedule === "every_4_weeks" && pay.anchor) {
    let d = pay.anchor;
    while (d < today) d = addDays(d, 28);
    while (addDays(d, -28) >= today) d = addDays(d, -28);
    return Array.from({ length: 26 }, (_, i) => addDays(d, i * 28));
  }
  const [y0, m0] = today.split("-").map(Number);
  return Array.from({ length: 24 }, (_, i) => {
    const y = y0 + Math.floor((m0 - 1 + i) / 12);
    const m = ((m0 - 1 + i) % 12) + 1;
    return `${y}-${pad(m)}-${pad(Math.min(pay.overrides[m] ?? pay.startDay, lastDay(y, m)))}`;
  }).filter((d) => d >= today);
}

/**
 * I6s's examples ("Sun 20 Dec → Fri 18 Dec"): the first usual payday from today that isn't a working
 * day, and the day each rule moves it to. None for the last working day, which is always one.
 */
export function nonworkingExample(today: IsoDate, pay: PaySettings, holidays: readonly BankHoliday[]): { date: IsoDate; before: IsoDate; after: IsoDate } | null {
  for (const date of nominalPaydays(today, pay)) {
    const before = periodContaining(date, { ...pay, nonworking: "before" }, holidays).start;
    if (before === date) continue;
    return { date, before, after: periodContaining(date, { ...pay, nonworking: "after" }, holidays).nextStart };
  }
  return null;
}
