import { paySettingsFrom, type BankHoliday, type HolidayRegion, type PaySettings } from "@/lib/calc";
import { allRows } from "./paging";
import type { Db } from "./types";

/** What a user's budget dates come from: their pay settings and their region's bank holidays. */
export type PayContext = { pay: PaySettings; holidays: BankHoliday[] };

/**
 * The signed-in user's pay settings (R122: the profile and its months paid on a different day) and
 * the bank holidays that move their payday: their region's, none for a budget not in £. The bank
 * holidays are read alongside the profile, all regions at once (a few hundred rows), so this costs
 * one round trip.
 */
export async function loadPayContext(supabase: Db): Promise<PayContext> {
  const [profile, holidays] = await Promise.all([
    supabase
      .from("profiles")
      .select("budget_start_day, pay_schedule, pay_anchor, nonworking_rule, holiday_region, currency, payday_overrides(month, day)")
      .single(),
    allRows((count) => supabase.from("bank_holidays").select("region, date, title", count).order("region").order("date")),
  ]);
  if (profile.error) throw profile.error;
  const pay = paySettingsFrom(profile.data, profile.data.payday_overrides);
  return {
    pay,
    holidays: pay.region ? holidays.filter((h) => h.region === pay.region).map((h) => ({ ...h, region: h.region as HolidayRegion })) : [],
  };
}
