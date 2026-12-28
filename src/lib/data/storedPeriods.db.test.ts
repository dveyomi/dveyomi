import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { editTarget } from "./budgetEdit";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { loadExpensesView } from "./expenses";
import { loadRecurringView, loadUpcoming } from "./recurring";

// David, 21 Dec: every profile gets 'before' when 0029 goes live, and a stored budget is never
// contradicted. A budget stored under the old rule keeps its dates wherever the app works out "this
// budget" or "the next"; the new rule applies from the next budget that is created. The weekdays are
// the point here, so the dates are fixed; nothing these call refuses a far-off today.

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

async function paidOn(day: number, stored: { start: string; end: string }): Promise<TestUser> {
  user = await createSignedInUser("stored-period");
  const profile = await user.client.from("profiles").update({ budget_start_day: day, nonworking_rule: "before" }).eq("user_id", user.id);
  if (profile.error) throw profile.error;
  const period = await user.client
    .from("budget_periods")
    .insert({ start_date: stored.start, end_date: stored.end, income_pence: 300000, savings_pence: 0 });
  if (period.error) throw period.error;
  return user;
}

describe("a budget stored under the old rule keeps its dates", () => {
  it("paid on the 20th, stored from Sun 20 Dec 2026: on 21 Dec this budget is 20 Dec to 19 Jan", async () => {
    // 'before' alone would start it on Fri 18 Dec.
    const u = await paidOn(20, { start: "2026-12-20", end: "2027-01-19" });
    const upcoming = await loadUpcoming(u.client, "2026-12-21");
    expect(upcoming.period).toEqual({ start: "2026-12-20", end: "2027-01-19", nextStart: "2027-01-20" });
    // The Bills window's next budget starts on the new rule's date: Wed 20 Jan; Sat 20 Feb moves to Fri 19 Feb.
    expect(upcoming.nextPeriod).toEqual({ start: "2027-01-20", end: "2027-02-18", nextStart: "2027-02-19" });
    expect((await loadRecurringView(u.client, "2026-12-21")).period.start).toBe("2026-12-20");
    const expenses = await loadExpensesView(u.client, "2026-12-21", { range: "period", month: null });
    expect(expenses.window.current).toEqual(upcoming.period);
    expect(expenses.currentPeriodMonth).toBe("2026-12");
    expect((await loadExpensesView(u.client, "2026-12-21", { range: "period", month: "2026-12" })).window.current.start).toBe("2026-12-20");
    // The budget before it (Expenses' last budget and ‹) runs to the day before it, from Fri 20 Nov:
    // no two-day budget for 18–19 Dec.
    expect(expenses.window.previous).toEqual({ start: "2026-11-20", end: "2026-12-19", nextStart: "2026-12-20" });
    expect((await loadExpensesView(u.client, "2026-12-21", { range: "period", month: "2026-11" })).window.current).toEqual(expenses.window.previous);
    // Next budget (D8): edits to it go to 20 Jan – 18 Feb.
    expect((await editTarget(u.client, "2026-12-21")).nextEnd).toBe("2027-02-18");
    // And ensureCurrentPeriod keeps the stored one.
    expect((await ensureCurrentPeriod(u.client, "2026-12-21"))?.start_date).toBe("2026-12-20");
  });

  it("paid on the 24th, stored to Wed 23 Dec: the next budget runs 24 Dec to Thu 21 Jan 2027", async () => {
    const u = await paidOn(24, { start: "2026-11-24", end: "2026-12-23" });
    // Bills: the next budget ends the day before Fri 22 Jan (Sun 24 Jan moved back).
    const upcoming = await loadUpcoming(u.client, "2026-12-22");
    expect(upcoming.period).toEqual({ start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" });
    expect(upcoming.nextPeriod).toEqual({ start: "2026-12-24", end: "2027-01-21", nextStart: "2027-01-22" });
    // Next budget (D8) the same.
    expect((await editTarget(u.client, "2026-12-22")).nextEnd).toBe("2027-01-21");
    // And it is created with those dates.
    const created = await ensureCurrentPeriod(u.client, "2026-12-24");
    expect({ start: created?.start_date, end: created?.end_date }).toEqual({ start: "2026-12-24", end: "2027-01-21" });
  });
});
