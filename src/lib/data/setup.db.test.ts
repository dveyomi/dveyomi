import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { realToday } from "@/db/testDates";
import { addDays } from "@/lib/calc";
import { AlreadyOnboardedError } from "./onboarding";
import { loadPayContext } from "./payday";
import { completeSetup, firstBudget, type SetupInput } from "./setup";

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

const input = (startDay: number): SetupInput => ({
  pay: { schedule: "monthly_date", startDay, anchor: null },
  currency: "EUR",
  incomePence: 428623,
  categories: [
    { name: "Grocery", kind: "need" },
    { name: "Gifts", kind: "want" },
  ],
  fund: { name: "Emergency savings", amountPence: 40000 },
});

describe("completeSetup (A2 → A3b)", () => {
  it("saves the currency and payday, a first budget from today, categories with no amounts and the fund", async () => {
    user = await createSignedInUser("setup");
    const today = realToday();
    const startDay = Number(addDays(today, 10).slice(8, 10));
    await completeSetup(user.client, user.id, input(startDay), today);
    const { pay, holidays } = await loadPayContext(user.client);
    const expected = firstBudget(today, pay, holidays);
    const [profile, periods, categories, allocations, funds, prompts] = await Promise.all([
      admin.from("profiles").select("currency, budget_start_day, pay_schedule").eq("user_id", user.id).single(),
      admin.from("budget_periods").select("start_date, end_date, income_pence, savings_pence").eq("user_id", user.id),
      admin.from("categories").select("name, kind").eq("user_id", user.id).order("name"),
      admin.from("allocations").select("id").eq("user_id", user.id),
      admin.from("funds").select("name").eq("user_id", user.id),
      admin.from("savings_prompts").select("status").eq("user_id", user.id),
    ]);
    expect(profile.data).toEqual({ currency: "EUR", budget_start_day: startDay, pay_schedule: "monthly_date" });
    expect(periods.data).toEqual([{ start_date: today, end_date: expected.end, income_pence: 428623, savings_pence: 40000 }]);
    expect(expected.start).toBe(today);
    expect(categories.data).toEqual([{ name: "Gifts", kind: "want" }, { name: "Grocery", kind: "need" }]);
    expect(allocations.data).toEqual([]);
    expect(funds.data).toEqual([{ name: "Emergency savings" }]);
    expect(prompts.data).toEqual([{ status: "waiting" }]);
  });

  it("with no fund, saves nothing aside; a second setup is refused", async () => {
    user = await createSignedInUser("setup");
    const today = realToday();
    await completeSetup(user.client, user.id, { ...input(Number(today.slice(8, 10))), fund: null }, today);
    const periods = await admin.from("budget_periods").select("savings_pence").eq("user_id", user.id);
    expect(periods.data).toEqual([{ savings_pence: 0 }]);
    const before = await admin.from("profiles").select("currency, budget_start_day, pay_schedule, pay_anchor").eq("user_id", user.id).single();
    // A stale tab on another device finishing later changes nothing: not the currency, not the payday.
    const stale: SetupInput = { ...input(1), currency: "USD", pay: { schedule: "every_4_weeks", startDay: 1, anchor: addDays(today, 3) } };
    await expect(completeSetup(user.client, user.id, stale, today)).rejects.toBeInstanceOf(AlreadyOnboardedError);
    const after = await admin.from("profiles").select("currency, budget_start_day, pay_schedule, pay_anchor").eq("user_id", user.id).single();
    expect(after.data).toEqual(before.data);
    expect(before.data).toMatchObject({ currency: "EUR", pay_schedule: "monthly_date", pay_anchor: null });
  });

  it("a refused setup (here a negative income) changes nothing on the profile", async () => {
    user = await createSignedInUser("setup");
    const today = realToday();
    const before = await admin.from("profiles").select("currency, budget_start_day, pay_schedule, pay_anchor").eq("user_id", user.id).single();
    await expect(completeSetup(user.client, user.id, { ...input(1), incomePence: -5 }, today)).rejects.toBeTruthy();
    const after = await admin.from("profiles").select("currency, budget_start_day, pay_schedule, pay_anchor").eq("user_id", user.id).single();
    expect(after.data).toEqual(before.data);
  });
});
