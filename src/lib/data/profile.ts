import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, type IsoDate, type PaySettings } from "@/lib/calc";
import { parseCurrency, parseLocale, type CurrencyCode, type Locale } from "@/lib/locale";
import { isTimeZone } from "@/lib/timezone";
import { ensureCurrentPeriod } from "./ensurePeriod";
import type { Db } from "./types";
import { loadPayContext, type PayContext } from "./payday";

/**
 * Stores the device's zone as the user's home zone, once: only while the
 * profile has never been detected. Afterwards the home zone changes only in
 * Settings; travelling moves "today" through the tz cookie, not this.
 */
export async function adoptDeviceTimezone(
  supabase: SupabaseClient,
  userId: string,
  zone: string,
): Promise<void> {
  if (!isTimeZone(zone)) return;
  const { error } = await supabase
    .from("profiles")
    .update({ timezone: zone, timezone_detected: true })
    .eq("user_id", userId)
    .eq("timezone_detected", false);
  if (error) throw error;
}

export type SettingsView = {
  startDay: number;
  timezone: string;
  language: Locale;
  currency: CurrencyCode;
  /** The day the next budget starts (after the latest one already made), or null with no budget yet. */
  nextBudgetStart: IsoDate | null;
  /** The paydays the budget follows (R122), for when a start-day change applies. */
  payContext: PayContext;
};

/** What Settings shows: the profile's budget and region settings, and when a start-day change would apply. */
export async function loadSettings(supabase: Db, today: IsoDate): Promise<SettingsView> {
  // Renew first, so "next" is counted from the budget the user is really in.
  await ensureCurrentPeriod(supabase, today);
  const [profile, latest, payContext] = await Promise.all([
    supabase.from("profiles").select("budget_start_day, timezone, language, currency").single(),
    supabase.from("budget_periods").select("end_date").order("start_date", { ascending: false }).limit(1).maybeSingle(),
    loadPayContext(supabase),
  ]);
  if (profile.error) throw profile.error;
  if (latest.error) throw latest.error;
  return {
    startDay: profile.data.budget_start_day,
    timezone: profile.data.timezone,
    language: parseLocale(profile.data.language),
    currency: parseCurrency(profile.data.currency),
    nextBudgetStart: latest.data ? addDays(latest.data.end_date, 1) : null,
    payContext,
  };
}

/**
 * Saves the budget start day. The budget the user is in keeps its dates;
 * ensureCurrentPeriod applies the new day from the next one.
 */
export async function setBudgetStartDay(supabase: Db, userId: string, day: number): Promise<void> {
  const { error } = await supabase.from("profiles").update({ budget_start_day: day }).eq("user_id", userId);
  if (error) throw error;
}

/** Saves the home time zone as the user's own choice, so device detection never replaces it. */
export async function setHomeTimezone(supabase: Db, userId: string, zone: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ timezone: zone, timezone_detected: true })
    .eq("user_id", userId);
  if (error) throw error;
}

/** Saves the app's language. */
export async function setLanguage(supabase: Db, userId: string, locale: Locale): Promise<void> {
  const { error } = await supabase.from("profiles").update({ language: locale }).eq("user_id", userId);
  if (error) throw error;
}

/** Saves the currency amounts are written in. Amounts are not converted. */
export async function setCurrency(supabase: Db, userId: string, currency: CurrencyCode): Promise<void> {
  const { error } = await supabase.from("profiles").update({ currency }).eq("user_id", userId);
  if (error) throw error;
}

/**
 * Saves the whole of the pay settings from Budget dates (I6): the profile's columns, then the months
 * paid on a different day (new ones written first, then the months no longer listed removed, so a
 * failure halfway never leaves fewer months than either version). Budgets already stored keep their
 * dates; the next one made follows these.
 */
export async function setPaySettings(supabase: Db, userId: string, pay: PaySettings): Promise<void> {
  const profile = await supabase
    .from("profiles")
    .update({
      pay_schedule: pay.schedule,
      budget_start_day: pay.startDay,
      pay_anchor: pay.schedule === "every_4_weeks" ? pay.anchor : null,
      nonworking_rule: pay.nonworking,
      holiday_region: pay.region,
    })
    .eq("user_id", userId);
  if (profile.error) throw profile.error;
  const months = Object.entries(pay.overrides).map(([month, day]) => ({ user_id: userId, month: Number(month), day: day as number }));
  if (months.length) {
    const upsert = await supabase.from("payday_overrides").upsert(months, { onConflict: "user_id,month" });
    if (upsert.error) throw upsert.error;
  }
  const keep = months.map((m) => m.month);
  let remove = supabase.from("payday_overrides").delete().eq("user_id", userId);
  if (keep.length) remove = remove.not("month", "in", `(${keep.join(",")})`);
  const removed = await remove;
  if (removed.error) throw removed.error;
}

export type SettingsHomeView = {
  pay: PaySettings;
  timezone: string;
  language: Locale;
  currency: CurrencyCode;
  /** Recurring payments still running (not ended before today): I1's "7". */
  recurringCount: number;
  /** Every trip, past and coming: I1's "5". */
  tripCount: number;
};

/** What I1 shows: the pay settings, region and the two counts, in one round trip. */
export async function loadSettingsHome(supabase: Db, today: IsoDate): Promise<SettingsHomeView> {
  const [profile, payContext, rules, trips] = await Promise.all([
    supabase.from("profiles").select("timezone, language, currency").single(),
    loadPayContext(supabase),
    supabase.from("recurring_rules").select("id", { count: "exact", head: true }).or(`end_date.is.null,end_date.gte.${today}`),
    supabase.from("trips").select("id", { count: "exact", head: true }),
  ]);
  if (profile.error) throw profile.error;
  if (rules.error) throw rules.error;
  if (trips.error) throw trips.error;
  return {
    pay: payContext.pay,
    timezone: profile.data.timezone,
    language: parseLocale(profile.data.language),
    currency: parseCurrency(profile.data.currency),
    recurringCount: rules.count ?? 0,
    tripCount: trips.count ?? 0,
  };
}
