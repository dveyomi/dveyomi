import { expect, test } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING, type SeededUser } from "../session";
import { boardDays, iso, seedExistingUser, seedNewUser } from "./seed";

// The audit's sample data must reproduce the boards' own numbers, or the side-by-side pairs mislead.
const stack = localStack();
let admin: SupabaseClient;
let existing: SeededUser | undefined;
let fresh: SeededUser | undefined;

test.beforeAll(async () => {
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  existing = await seedExistingUser(stack!, admin);
  fresh = await seedNewUser(stack!, admin);
});

test.afterAll(async () => {
  for (const u of [existing, fresh]) if (u) await admin.auth.admin.deleteUser(u.id);
});

test("the existing user's Trips list shows Taiwan on day 10 of 43", async ({ page, baseURL }) => {
  await page.context().addCookies(existing!.cookies.map((c) => ({ ...c, url: baseURL! })));
  await page.goto("/expenses/trips");
  await expect(page.getByText("Day 10 of 43").first()).toBeVisible();
});

test("the existing user's Taiwan spending adds up to the board's £312.40, £112.24 of it cash", async () => {
  const trip = await admin.from("trips").select("start_date,end_date").eq("user_id", existing!.id).eq("name", "Taiwan").single();
  const rows = await admin
    .from("transactions")
    .select("amount_pence,paid_with")
    .eq("user_id", existing!.id)
    .gte("date", trip.data!.start_date)
    .lte("date", trip.data!.end_date);
  const total = rows.data!.reduce((sum, r) => sum + r.amount_pence, 0);
  const cash = rows.data!.filter((r) => r.paid_with === "cash").reduce((sum, r) => sum + r.amount_pence, 0);
  expect({ total, cash }).toEqual({ total: 31240, cash: 11224 });
});

test("the existing user's Saving tab lists the board's funds", async ({ page, baseURL }) => {
  await page.context().addCookies(existing!.cookies.map((c) => ({ ...c, url: baseURL! })));
  await page.goto("/budget?tab=saving");
  await expect(page.getByText("Emergency savings").first()).toBeVisible();
});

test("the new user lands on onboarding", async ({ page, baseURL }) => {
  await page.context().addCookies(fresh!.cookies.map((c) => ({ ...c, url: baseURL! })));
  await page.goto("/budget");
  await expect(page).toHaveURL(/onboarding/);
});

// The boards' own figures, read back from the database after seeding (offsets from today: the boards are drawn
// on 13 Dec inside the budget 24 Nov - 23 Dec and the trip 4 Dec - 15 Jan, see boardDays in seed.ts).
test("the existing user's budget, bills, categories and Taiwan plan are the boards' numbers", async () => {
  const uid = existing!.id;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const q = async (r: PromiseLike<{ data: any; error: unknown }>) => {
    const { data, error } = await r;
    if (error) throw error;
    return data;
  };
  const period = await q(admin.from("budget_periods").select("id,start_date,end_date,income_pence,savings_pence").eq("user_id", uid).single());
  expect({ start: period.start_date, end: period.end_date }).toEqual({ start: iso(boardDays.budgetStart), end: iso(boardDays.budgetEnd) });
  expect(period.income_pence - period.savings_pence).toBe(388623); // £3,886.23

  const txns = await q(admin.from("transactions").select("amount_pence,fund_id,date").eq("user_id", uid).gte("date", period.start_date).lte("date", period.end_date));
  expect(txns.filter((t: { fund_id: string | null }) => t.fund_id === null).reduce((n: number, t: { amount_pence: number }) => n + t.amount_pence, 0)).toBe(152925); // £1,529.25 spent

  const cats = await q(admin.from("categories").select("name").eq("user_id", uid));
  expect(cats.map((c: { name: string }) => c.name).sort()).toEqual(
    ["Debts", "Eating out & Socialising", "Grocery", "Health and fitness", "Housing", "Shopping", "Subscription", "Transport"].sort(),
  );

  // Monthly payments: the ones still to come this budget, and every one next budget.
  const rules = await q(admin.from("recurring_rules").select("anchor_date, recurring_prices(amount_pence)").eq("user_id", uid));
  const today = iso(0);
  const monthly = rules.map((r: { anchor_date: string; recurring_prices: { amount_pence: number }[] }) => ({ anchor: r.anchor_date, pence: r.recurring_prices[0].amount_pence }));
  const left = monthly.filter((r: { anchor: string }) => r.anchor >= today && r.anchor <= period.end_date);
  expect({ n: left.length, pence: left.reduce((n: number, r: { pence: number }) => n + r.pence, 0) }).toEqual({ n: 5, pence: 12298 }); // £122.98 by 23 Dec
  expect({ n: monthly.length, pence: monthly.reduce((n: number, r: { pence: number }) => n + r.pence, 0) }).toEqual({ n: 6, pence: 107298 }); // £1,072.98 next budget

  const taiwan = await q(admin.from("trips").select("id,start_date,end_date,budget_pence").eq("user_id", uid).eq("name", "Taiwan").single());
  expect({ start: taiwan.start_date, end: taiwan.end_date, plan: taiwan.budget_pence }).toEqual({ start: iso(boardDays.taiwanStart), end: iso(boardDays.taiwanEnd), plan: 323000 });
  const costs = await q(admin.from("trip_costs").select("name,planned_pence").eq("trip_id", taiwan.id));
  expect(Object.fromEntries(costs.map((c: { name: string; planned_pence: number }) => [c.name, c.planned_pence]))).toEqual({ Flights: 70000, Stay: 60000 });
  expect(taiwan.budget_pence - 130000).toBe(193000); // spending money £1,930
});
