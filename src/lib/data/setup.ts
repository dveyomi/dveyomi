import { DEFAULT_I18N, type I18n } from "@/i18n/format";
import { paySettingsFrom, periodContaining, PAY_SCHEDULES, type BankHoliday, type HolidayRegion, type IsoDate, type PaySchedule, type PaySettings } from "@/lib/calc";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/locale";
import { checkName, firstDuplicate, isAmount, isRecord, MAX_CATEGORIES, type Check } from "@/lib/validation/common";
import { isIsoDate } from "@/lib/validation/expense";
import { AlreadyOnboardedError } from "./onboarding";
import { allRows } from "./paging";
import type { Db } from "./types";

/** What setup collects (A2, A3, A3b). Categories come without amounts (A3); the fund is optional. */
export type SetupInput = {
  pay: { schedule: PaySchedule; startDay: number; anchor: IsoDate | null };
  currency: CurrencyCode;
  incomePence: number;
  categories: { name: string; kind: "need" | "want" }[];
  fund: { name: string; amountPence: number } | null;
};

/** Checks untrusted setup answers; names come back trimmed. */
export function checkSetup(raw: unknown, i18n: I18n = DEFAULT_I18N): Check<SetupInput> {
  const s = i18n.m.setup;
  const fail = (error: string): Check<SetupInput> => ({ ok: false, error });
  if (!isRecord(raw) || !isRecord(raw.pay)) return fail(i18n.m.onboarding.missing);
  const schedule = PAY_SCHEDULES.find((x) => x === (raw.pay as Record<string, unknown>).schedule);
  const { startDay, anchor } = raw.pay as Record<string, unknown>;
  if (!schedule || !Number.isInteger(startDay) || (startDay as number) < 1 || (startDay as number) > 31) return fail(i18n.m.onboarding.startDay);
  if (schedule === "every_4_weeks" && (typeof anchor !== "string" || !isIsoDate(anchor))) return fail(i18n.m.onboarding.startDay);
  const currency = CURRENCY_CODES.find((c) => c === raw.currency);
  if (!currency) return fail(i18n.m.settings.chooseCurrency);
  if (!isAmount(raw.incomePence, 1, currency)) return fail(s.incomeNeeded);
  if (!Array.isArray(raw.categories) || raw.categories.length === 0) return fail(s.pickOne);
  if (raw.categories.length > MAX_CATEGORIES) return fail(i18n.m.allocation.tooMany(MAX_CATEGORIES));
  const categories: SetupInput["categories"] = [];
  for (const c of raw.categories as unknown[]) {
    if (!isRecord(c)) return fail(s.pickOne);
    const name = checkName(c.name, "category", i18n);
    if (!name.ok) return name;
    if (c.kind !== "need" && c.kind !== "want") return fail(i18n.m.onboarding.markKind(name.value));
    categories.push({ name: name.value, kind: c.kind });
  }
  const dup = firstDuplicate(categories.map((c) => c.name));
  if (dup) return fail(s.nameTaken(dup));
  let fund: SetupInput["fund"] = null;
  if (raw.fund !== null && raw.fund !== undefined) {
    if (!isRecord(raw.fund) || typeof raw.fund.name !== "string" || !raw.fund.name.trim()) return fail(s.fundNeedsName);
    const name = checkName(raw.fund.name, "fund", i18n);
    if (!name.ok) return name;
    if (!isAmount(raw.fund.amountPence, 0, currency)) return fail(i18n.m.onboarding.fundMonthly(name.value));
    if (raw.fund.amountPence > (raw.incomePence as number)) return fail(s.fundTooMuch);
    fund = { name: name.value, amountPence: raw.fund.amountPence };
  }
  return {
    ok: true,
    value: {
      pay: { schedule, startDay: startDay as number, anchor: schedule === "every_4_weeks" ? (anchor as string) : null },
      currency,
      incomePence: raw.incomePence as number,
      categories,
      fund,
    },
  };
}

/**
 * The first budget's dates. On a payday, a whole budget; between paydays it starts today and ends the
 * day before the next payday (R120: a late first budget is short).
 */
export function firstBudget(today: IsoDate, pay: PaySettings, holidays: readonly BankHoliday[]): { start: IsoDate; end: IsoDate } {
  return { start: today, end: periodContaining(today, pay, holidays).end };
}

/**
 * Saves setup in one call (`complete_onboarding`, 0044): the first budget, its categories (no amounts
 * yet) and the fund with its savings each payday, and on the profile the home currency and how the
 * user is paid (the rule, region and months paid on a different day stay as they are). The database
 * writes the profile under its lock after every check, so a refused call changes nothing; when the
 * user already has a budget it throws AlreadyOnboardedError.
 */
export async function completeSetup(supabase: Db, userId: string, input: SetupInput, today: IsoDate): Promise<void> {
  const { profile, holidays } = await loadSetupContext(supabase, userId);
  const pay = paySettingsFrom(
    { ...profile, currency: input.currency, pay_schedule: input.pay.schedule, budget_start_day: input.pay.startDay, pay_anchor: input.pay.anchor },
    profile.payday_overrides,
  );
  const { start, end } = firstBudget(today, pay, pay.region ? holidays.filter((h) => h.region === pay.region) : []);
  const savings = input.fund?.amountPence ?? 0;
  const { error } = await supabase.rpc("complete_onboarding", {
    p_start_day: input.pay.startDay,
    p_start: start,
    p_end: end,
    p_income_pence: input.incomePence,
    p_savings_pence: savings,
    p_categories: input.categories.map((c) => ({ name: c.name, kind: c.kind, amount_pence: 0 })),
    p_funds: input.fund ? [{ name: input.fund.name, amount_pence: input.fund.amountPence, already_saved_pence: 0 }] : [],
    p_currency: input.currency,
    p_pay_schedule: input.pay.schedule,
    p_pay_anchor: input.pay.anchor ?? undefined,
  });
  if (error?.code === "PT409") throw new AlreadyOnboardedError();
  if (error) throw error;
}

/** The profile's pay settings as stored and every region's bank holidays: the region follows the currency being saved. */
async function loadSetupContext(supabase: Db, userId: string) {
  const [profile, holidays] = await Promise.all([
    supabase
      .from("profiles")
      .select("budget_start_day, pay_schedule, pay_anchor, nonworking_rule, holiday_region, currency, payday_overrides(month, day)")
      .eq("user_id", userId)
      .single(),
    allRows((count) => supabase.from("bank_holidays").select("region, date, title", count).order("region").order("date")),
  ]);
  if (profile.error) throw profile.error;
  return { profile: profile.data, holidays: holidays.map((h) => ({ ...h, region: h.region as HolidayRegion })) };
}
