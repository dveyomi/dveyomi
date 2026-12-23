import { paySettingsFrom, type BankHoliday, type HolidayRegion, type Paydays, type PaySettings, type StoredPeriod } from "@/lib/calc";
import { allRows } from "./paging";
import type { Db } from "./types";

/**
 * What a user's budget dates come from: their pay settings, their region's bank holidays and the
 * budgets already stored, which keep their dates (`budgetPeriodContaining`).
 */
export type PayContext = Paydays & { pay: PaySettings; holidays: BankHoliday[]; stored: StoredPeriod[] };

/**
 * The signed-in user's pay settings (R122: the profile and its months paid on a different day) and
 * the bank holidays that move their payday: their region's, none for a budget not in £, and their
 * stored budgets' dates. All three are read at once (bank holidays for every region, a few hundred
 * rows; a budget a month), so this costs one round trip.
 */
export async function loadPayContext(supabase: Db): Promise<PayContext> {
  const [profile, holidays, stored] = await Promise.all([
    supabase
      .from("profiles")
      .select("budget_start_day, pay_schedule, pay_anchor, nonworking_rule, holiday_region, currency, payday_overrides(month, day)")
      .single(),
    allRows((count) => supabase.from("bank_holidays").select("region, date, title", count).order("region").order("date")),
    allRows((count) => supabase.from("budget_periods").select("start_date, end_date", count).order("start_date")),
  ]);
  if (profile.error) throw profile.error;
  const pay = paySettingsFrom(profile.data, profile.data.payday_overrides);
  return {
    pay,
    holidays: pay.region ? holidays.filter((h) => h.region === pay.region).map((h) => ({ ...h, region: h.region as HolidayRegion })) : [],
    stored: stored.map((p) => ({ start: p.start_date, end: p.end_date })),
  };
}

/**
 * Budget dates (I6): the pay settings as saved, with every region's bank holidays (a change of region
 * shows its own dates before saving) and the stored budgets, which keep their dates.
 */
export async function loadBudgetDates(supabase: Db): Promise<PayContext & { allHolidays: BankHoliday[] }> {
  const [context, holidays] = await Promise.all([
    loadPayContext(supabase),
    allRows((count) => supabase.from("bank_holidays").select("region, date, title", count).order("region").order("date")),
  ]);
  return { ...context, allHolidays: holidays.map((h) => ({ ...h, region: h.region as HolidayRegion })) };
}
