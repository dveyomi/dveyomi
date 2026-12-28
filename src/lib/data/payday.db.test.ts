import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { addDays, periodContaining } from "@/lib/calc";
import { realToday } from "@/db/testDates";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { loadPayContext } from "./payday";

// Paydays from the profile (R122): the data layer reads the user's pay settings, months paid on a
// different day and their region's bank holidays (seeded locally from the recorded GOV.UK list).

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

async function signIn(patch: Record<string, unknown> = {}): Promise<TestUser> {
  user = await createSignedInUser("payday");
  const { error } = await user.client.from("profiles").update(patch).eq("user_id", user.id);
  if (error) throw error;
  return user;
}

describe("loadPayContext", () => {
  it("the default profile moves a payday on a weekend or bank holiday to the working day before", async () => {
    const u = await signIn({ budget_start_day: 24 });
    const { pay, holidays } = await loadPayContext(u.client);
    expect(pay).toMatchObject({ schedule: "monthly_date", startDay: 24, nonworking: "before", region: "england-and-wales", overrides: {} });
    // 24 Jan 2027 is a Sunday: the budget from 24 Dec ends Thu 21 Jan, the day before Fri 22 Jan.
    expect(periodContaining("2027-01-01", pay, holidays)).toEqual({ start: "2026-12-24", end: "2027-01-21", nextStart: "2027-01-22" });
  });

  it("reads the schedule, the rule, the region's bank holidays and the months paid on another day", async () => {
    const u = await signIn({ budget_start_day: 24, nonworking_rule: "before", holiday_region: "scotland" });
    const added = await u.client.from("payday_overrides").insert({ month: 12, day: 20 });
    expect(added.error).toBeNull();
    const { pay, holidays } = await loadPayContext(u.client);
    expect(pay).toMatchObject({ nonworking: "before", region: "scotland", overrides: { 12: 20 } });
    // Only Scotland's: St Andrew's Day, not England's Easter Monday.
    expect(holidays.map((h) => h.date)).toContain("2026-11-30");
    expect(holidays.every((h) => h.region === "scotland")).toBe(true);
    expect(holidays.length).toBe(BANK_HOLIDAYS.filter((h) => h.region === "scotland").length);
    // December on the 20th (a Sunday) → Fri 18 Dec; January's 24th (a Sunday) → Fri 22 Jan.
    expect(periodContaining("2026-12-25", pay, holidays)).toEqual({ start: "2026-12-18", end: "2027-01-21", nextStart: "2027-01-22" });
  });

  it("a budget not in £ gets no bank holidays", async () => {
    const u = await signIn({ currency: "TWD" });
    const { pay, holidays } = await loadPayContext(u.client);
    expect(pay.region).toBeNull();
    expect(holidays).toEqual([]);
  });
});

describe("ensureCurrentPeriod with pay settings", () => {
  it("a new budget runs to the day before the next payday the settings give (last working day)", async () => {
    const u = await signIn({ pay_schedule: "last_working_day", nonworking_rule: "before" });
    const today = realToday();
    // The last budget ended the day before yesterday, so today needs a new one.
    const ended = addDays(today, -2);
    const ins = await u.client
      .from("budget_periods")
      .insert({ start_date: addDays(ended, -27), end_date: ended, income_pence: 300000, savings_pence: 0 });
    expect(ins.error).toBeNull();
    const { pay, holidays } = await loadPayContext(u.client);
    const expected = periodContaining(today, pay, holidays);
    const row = await ensureCurrentPeriod(u.client, today);
    expect(row?.end_date).toBe(expected.end);
    expect(row?.start_date).toBe(expected.start <= ended ? addDays(ended, 1) : expected.start);
  });
});
