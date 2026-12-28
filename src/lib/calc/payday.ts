import { addDays, daysBetween, lastDayOfMonth, type IsoDate } from "./dates";

/**
 * Paydays (R122, Settings › Budget dates). A budget runs from one payday to the day before the
 * next. How you're paid: a date each month (`budget_start_day`, months paid on a different day in
 * `overrides`), the last working day of the month, or every 4 weeks from `anchor`. A payday that
 * isn't a working day moves by `nonworking`: to the working day before (a bank holiday right after
 * a weekend goes back to the Friday), the working day after, or not at all. Bank holidays are
 * GOV.UK's for `region`; a budget outside £ has no region and moves for weekends only.
 */

export type PaySchedule = "monthly_date" | "last_working_day" | "every_4_weeks";
export type NonworkingRule = "before" | "after" | "none";
export type HolidayRegion = "england-and-wales" | "scotland" | "northern-ireland";

export const PAY_SCHEDULES: readonly PaySchedule[] = ["monthly_date", "last_working_day", "every_4_weeks"];
export const NONWORKING_RULES: readonly NonworkingRule[] = ["before", "after", "none"];
export const HOLIDAY_REGIONS: readonly HolidayRegion[] = ["england-and-wales", "scotland", "northern-ireland"];

export type PaySettings = {
  schedule: PaySchedule;
  /** monthly_date: the day of the month (a short month uses its last day). */
  startDay: number;
  /** every_4_weeks: one payday; the others are 28 days apart from it. */
  anchor: IsoDate | null;
  nonworking: NonworkingRule;
  /** Whose bank holidays count; null moves for weekends only. */
  region: HolidayRegion | null;
  /** monthly_date: month (1–12) → the day paid instead that month. */
  overrides: Readonly<Partial<Record<number, number>>>;
};

export type BankHoliday = { region: HolidayRegion; date: IsoDate; title: string };

/** Calendar months, nothing moved: the Expenses tab's "month" range, and a plain day of the month. */
export function monthlyOn(day: number): PaySettings {
  return { schedule: "monthly_date", startDay: day, anchor: null, nonworking: "none", region: null, overrides: {} };
}

/** The profile columns a budget's paydays come from. */
export type PayProfile = {
  budget_start_day: number;
  pay_schedule: string;
  pay_anchor: IsoDate | null;
  nonworking_rule: string;
  holiday_region: string | null;
  currency: string;
};

/**
 * A profile's pay settings. A budget not in £ has no bank holidays (R122: it moves for weekends
 * only), whatever region is stored. Every 4 weeks without an anchor falls back to the day of the
 * month (the database refuses that pair; this keeps a bad row from breaking every screen).
 */
export function paySettingsFrom(profile: PayProfile, overrides: { month: number; day: number }[] = []): PaySettings {
  const schedule = (PAY_SCHEDULES as readonly string[]).includes(profile.pay_schedule) ? (profile.pay_schedule as PaySchedule) : "monthly_date";
  const nonworking = (NONWORKING_RULES as readonly string[]).includes(profile.nonworking_rule) ? (profile.nonworking_rule as NonworkingRule) : "none";
  const region =
    profile.currency === "GBP" && (HOLIDAY_REGIONS as readonly string[]).includes(profile.holiday_region ?? "")
      ? (profile.holiday_region as HolidayRegion)
      : null;
  return {
    schedule: schedule === "every_4_weeks" && !profile.pay_anchor ? "monthly_date" : schedule,
    startDay: profile.budget_start_day,
    anchor: profile.pay_anchor,
    nonworking,
    region,
    overrides: Object.fromEntries(overrides.map((o) => [o.month, o.day])),
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function weekday(d: IsoDate): number {
  // 2024-01-07 was a Sunday: 0 = Sunday … 6 = Saturday.
  return (((daysBetween("2024-01-07", d) % 7) + 7) % 7);
}

/** The dates of `region`'s bank holidays, as a set (empty with no region). */
function holidaySet(region: HolidayRegion | null, holidays: readonly BankHoliday[]): ReadonlySet<IsoDate> {
  return new Set(region ? holidays.filter((h) => h.region === region).map((h) => h.date) : []);
}

function isWorkingDay(d: IsoDate, off: ReadonlySet<IsoDate>): boolean {
  const w = weekday(d);
  return w !== 0 && w !== 6 && !off.has(d);
}

/** `d` moved off weekends and bank holidays by `rule`. */
function moved(d: IsoDate, rule: NonworkingRule, off: ReadonlySet<IsoDate>): IsoDate {
  if (rule === "none") return d;
  const step = rule === "before" ? -1 : 1;
  let day = d;
  while (!isWorkingDay(day, off)) day = addDays(day, step);
  return day;
}

function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const idx = year * 12 + (month - 1) + delta;
  return [Math.floor(idx / 12), (idx % 12) + 1];
}

/** The 4-weekly dates as scheduled (before moving), the first on or after `from`. */
function fourWeeklyOnOrAfter(anchor: IsoDate, from: IsoDate): IsoDate {
  const k = Math.ceil(daysBetween(anchor, from) / 28);
  return addDays(anchor, k * 28);
}

function paydayIn(year: number, month: number, s: PaySettings, off: ReadonlySet<IsoDate>): IsoDate {
  const last = lastDayOfMonth(year, month);
  if (s.schedule === "last_working_day") {
    // The last working day is always in its own month: it never moves forward.
    return moved(`${year}-${pad(month)}-${pad(last)}`, "before", off);
  }
  if (s.schedule === "every_4_weeks") {
    return moved(fourWeeklyOnOrAfter(s.anchor!, `${year}-${pad(month)}-01`), s.nonworking, off);
  }
  const day = s.overrides[month] ?? s.startDay;
  return moved(`${year}-${pad(month)}-${pad(Math.min(day, last))}`, s.nonworking, off);
}

/**
 * The payday for month `month` ("2027-01"), moved for weekends and the region's bank holidays.
 * Every 4 weeks: the first payday scheduled in that month (a month can have two).
 */
export function paydayFor(month: string, settings: PaySettings, holidays: readonly BankHoliday[]): IsoDate {
  const [y, m] = month.split("-").map(Number);
  return paydayIn(y, m, settings, holidaySet(settings.region, holidays));
}

/**
 * Paydays around `date`, in order: at least two before it and two after. A moved payday can fall in
 * the month before (1 May 2027 is a Saturday, so it's Fri 30 Apr), so neighbouring months count too.
 */
function paydaysAround(date: IsoDate, s: PaySettings, off: ReadonlySet<IsoDate>): IsoDate[] {
  const days = new Set<IsoDate>();
  if (s.schedule === "every_4_weeks") {
    const first = fourWeeklyOnOrAfter(s.anchor!, addDays(date, -84));
    for (let i = 0; i < 7; i++) days.add(moved(addDays(first, i * 28), s.nonworking, off));
  } else {
    const [y, m] = date.split("-").map(Number);
    for (let delta = -3; delta <= 3; delta++) {
      const [yy, mm] = shiftMonth(y, m, delta);
      days.add(paydayIn(yy, mm, s, off));
    }
  }
  return [...days].sort();
}

/** The budget that `date` falls in: from the last payday on or before it to the day before the next. */
export function budgetContaining(date: IsoDate, settings: PaySettings, holidays: readonly BankHoliday[]): { start: IsoDate; nextStart: IsoDate } {
  const days = paydaysAround(date, settings, holidaySet(settings.region, holidays));
  const i = days.findLastIndex((d) => d <= date);
  return { start: days[i], nextStart: days[i + 1] };
}

/**
 * GOV.UK's bank-holidays.json (`{ "england-and-wales": { events: [{ title, date }] }, … }`) as rows,
 * or null when it isn't that shape or a region is missing: a bad file must never replace good rows.
 */
export function parseBankHolidays(json: unknown): BankHoliday[] | null {
  if (!json || typeof json !== "object") return null;
  const rows: BankHoliday[] = [];
  for (const region of HOLIDAY_REGIONS) {
    const events = (json as Record<string, { events?: unknown }>)[region]?.events;
    if (!Array.isArray(events) || events.length === 0) return null;
    for (const e of events) {
      const date = (e as { date?: unknown })?.date;
      const title = (e as { title?: unknown })?.title;
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof title !== "string" || !title.trim()) return null;
      rows.push({ region, date, title: title.trim().slice(0, 100) });
    }
  }
  return rows;
}

/** Why a budget starts before (or after) its payday: the day it's paid that month and what's on it. */
export type PaydayMove = { /** "2026-12" */ month: string; day: number } & ({ weekday: number } | { holiday: string });

/**
 * D8m (R122): the budget starting on `start` was moved off its payday, and why ("your December pay
 * day, the 20th, is a Sunday"). Only for a day of the month (the last working day and every 4 weeks
 * aren't a day that moves), and only when the pay settings give this start: a stored budget always
 * wins, and one starting elsewhere isn't explained. `weekday` is 0 = Sunday … 6 = Saturday.
 */
export function paydayMove(start: IsoDate, settings: PaySettings, holidays: readonly BankHoliday[]): PaydayMove | null {
  if (settings.schedule !== "monthly_date" || settings.nonworking === "none") return null;
  const own = start.slice(0, 7);
  const months = [own, ...[1, -1].map((delta) => {
    const [y, m] = own.split("-").map(Number);
    const [yy, mm] = shiftMonth(y, m, delta);
    return `${yy}-${pad(mm)}`;
  })];
  const month = months.find((mo) => paydayFor(mo, settings, holidays) === start);
  if (!month) return null;
  const [y, m] = month.split("-").map(Number);
  const day = Math.min(settings.overrides[m] ?? settings.startDay, lastDayOfMonth(y, m));
  const nominal = `${y}-${pad(m)}-${pad(day)}`;
  if (nominal === start) return null;
  const holiday = settings.region ? holidays.find((h) => h.region === settings.region && h.date === nominal) : undefined;
  return holiday ? { month, day, holiday: holiday.title } : { month, day, weekday: weekday(nominal) };
}
