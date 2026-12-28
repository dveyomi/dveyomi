import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TEST_TODAY_COOKIE } from "../../src/lib/clock";
import { enGB as en } from "../../src/i18n/messages";
import { ANY, rx } from "./say";
import { adminClient, localStack, STACK_MISSING, type SeededUser } from "../session";
import { dropAudit, seedAudit, type Audit } from "./harness";
import { accounts, type AccountName } from "./scenarios";
import { boardDays, iso } from "./seed";

// The audit's sample data must reproduce the boards' own numbers, or the side-by-side pairs mislead.
// Every named account is seeded here and its key numbers read back.
const stack = localStack();
let admin: SupabaseClient;
let audit: Audit | undefined;

test.beforeAll(async () => {
  test.setTimeout(600_000);
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  audit = await seedAudit(stack!, admin, Object.keys(accounts) as AccountName[]);
});

test.afterAll(async () => {
  if (audit) await dropAudit(audit);
});

const user = (name: AccountName): SeededUser => audit!.accounts[name]!.user!;

async function signIn(page: Page, baseURL: string, name: AccountName) {
  await page.context().addCookies(user(name).cookies.map((c) => ({ ...c, url: baseURL })));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const q = async (r: PromiseLike<{ data: any; error: unknown }>) => {
  const { data, error } = await r;
  if (error) throw error;
  return data;
};

test("mid-budget: the Trips list shows Taiwan on day 10 of 43", async ({ page, baseURL }) => {
  await signIn(page, baseURL!, "mid-budget");
  await page.goto("/expenses/trips");
  await expect(page.getByText(en.trips.dayOf(10, 43)).filter({ visible: true }).first()).toBeVisible();
});

test("the test clock moves the app's today: a day later Taiwan is on day 11", async ({ page, baseURL }) => {
  test.skip(
    !!process.env.E2E_BASE_URL,
    "E2E_BASE_URL runs against a server you started, which may not have E2E_TEST_CLOCK=1; only the server Playwright starts sets it",
  );
  await signIn(page, baseURL!, "mid-budget");
  await page.context().addCookies([{ name: TEST_TODAY_COOKIE, value: iso(1), url: baseURL! }]);
  await page.goto("/expenses/trips");
  await expect(page.getByText(en.trips.dayOf(11, 43)).filter({ visible: true }).first()).toBeVisible();
});

test("mid-budget: Taiwan spending adds up to the board's £312.40, £112.24 of it cash", async () => {
  const trip = await q(admin.from("trips").select("start_date,end_date").eq("user_id", user("mid-budget").id).eq("name", "Taiwan").single());
  const rows = await q(admin.from("transactions").select("amount_pence,paid_with").eq("user_id", user("mid-budget").id).gte("date", trip.start_date).lte("date", trip.end_date));
  const total = rows.reduce((sum: number, r: { amount_pence: number }) => sum + r.amount_pence, 0);
  const cash = rows.filter((r: { paid_with: string }) => r.paid_with === "cash").reduce((sum: number, r: { amount_pence: number }) => sum + r.amount_pence, 0);
  expect({ total, cash }).toEqual({ total: 31240, cash: 11224 });
});

test("mid-budget: the Saving tab lists the board's funds", async ({ page, baseURL }) => {
  await signIn(page, baseURL!, "mid-budget");
  await page.goto("/budget?tab=saving");
  await expect(page.getByText("Emergency savings").filter({ visible: true }).first()).toBeVisible();
});

// The boards' own figures, read back from the database after seeding (offsets from today: the boards are drawn
// on 13 Dec inside the budget 24 Nov - 23 Dec and the trip 4 Dec - 15 Jan, see boardDays in seed.ts).
test("mid-budget: the budget, bills, categories and Taiwan plan are the boards' numbers", async () => {
  const uid = user("mid-budget").id;
  const period = await q(admin.from("budget_periods").select("id,start_date,end_date,income_pence,savings_pence").eq("user_id", uid).single());
  // It ends the day before its start day next month: 23 Dec on the boards (24 Nov starts it), a day later when
  // the month it starts in has 31 days (2 Dec - 1 Jan), so boardDays.budgetEnd holds only after a 30-day month.
  const start = iso(boardDays.budgetStart);
  const [y, m, d] = start.split("-").map(Number);
  const end = new Date(Date.UTC(y, m, d - 1)).toISOString().slice(0, 10);
  expect({ start: period.start_date, end: period.end_date }).toEqual({ start, end });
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

test("new-user: signed up, no budget: Budget says so and setup is open (A6, A1b)", async ({ page, baseURL }) => {
  await signIn(page, baseURL!, "new-user");
  await page.goto("/budget");
  await expect(page.getByRole("heading", { name: en.setup.noBudgetTitle })).toBeVisible();
  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: en.setup.title })).toBeVisible();
});

test("skipped-setup: a budget from today with the seven categories and nothing else", async () => {
  const uid = user("skipped-setup").id;
  const period = await q(admin.from("budget_periods").select("start_date,income_pence,savings_pence").eq("user_id", uid).single());
  expect(period).toEqual({ start_date: iso(0), income_pence: 418623, savings_pence: 0 });
  expect(await q(admin.from("categories").select("id").eq("user_id", uid))).toHaveLength(7);
  for (const table of ["funds", "recurring_rules", "debts", "trips", "transactions"]) {
    expect(await q(admin.from(table).select("id").eq("user_id", uid)), table).toEqual([]);
  }
});

test("no-categories: a budget of £4,186.23 and no categories (D11)", async ({ page, baseURL }) => {
  const uid = user("no-categories").id;
  expect(await q(admin.from("categories").select("id").eq("user_id", uid))).toEqual([]);
  await signIn(page, baseURL!, "no-categories");
  await page.goto("/budget");
  await expect(page.getByText("£4,186.23").filter({ visible: true }).first()).toBeVisible();
});

test("ended-budget: the last budget ended yesterday, unreviewed, with £373.83 left over (D1b, D9)", async ({ page, baseURL }) => {
  const periods = await q(admin.from("budget_periods").select("start_date,end_date,reviewed_at").eq("user_id", user("ended-budget").id).order("start_date"));
  expect(periods.map((p: { end_date: string; reviewed_at: string | null }) => p.reviewed_at !== null)).toEqual([true, false, false]);
  expect(periods[1].end_date).toBe(iso(-1));
  expect(periods[2].start_date).toBe(iso(0));
  await signIn(page, baseURL!, "ended-budget");
  await page.goto("/budget");
  // Scoped to the tab panel: while the page streams in, a hidden copy of it can sit beside it.
  const spending = page.getByRole("tabpanel", { name: en.budget.tabs.spending });
  await expect(spending.getByText(en.budget.actionRequired)).toBeVisible();
  await expect(spending.getByText(en.budget.leftOver("£373.83"))).toBeVisible();
  await page.goto("/review");
  await expect(page.getByRole("button", { name: en.review.carryOver("£373.83") })).toBeVisible();
  await expect(page.getByText(rx(en.review.tipOver(ANY, ANY, "£180"), "within")).filter({ visible: true })).toBeVisible();
});

test("reviewed-budget: the £373.83 was carried into the new budget (D9c, D9r, D8, D1c)", async () => {
  const uid = user("reviewed-budget").id;
  const moves = await q(admin.from("leftover_movements").select("amount_pence,destination").eq("user_id", uid));
  expect(moves).toEqual([{ amount_pence: 37383, destination: "next_period" }]);
});

test("over-budget: Eating out & Socialising is £84.20 over, and so is the budget (D10, D13)", async ({ page, baseURL }) => {
  const uid = user("over-budget").id;
  const eating = await q(admin.from("categories").select("id").eq("user_id", uid).eq("name", "Eating out & Socialising").single());
  const spent = await q(admin.from("transactions").select("amount_pence").eq("category_id", eating.id));
  const budget = await q(admin.from("allocations").select("amount_pence").eq("category_id", eating.id).single());
  expect(spent.reduce((n: number, t: { amount_pence: number }) => n + t.amount_pence, 0) - budget.amount_pence).toBe(8420);
  await signIn(page, baseURL!, "over-budget");
  await page.goto("/budget");
  const spending = page.getByRole("tabpanel", { name: en.budget.tabs.spending });
  await expect(spending.getByText(en.budget.overByTitle)).toBeVisible();
  await expect(spending.getByText("£84.20").first()).toBeVisible();
});

test("trip-ended: Taiwan ended yesterday", async () => {
  const taiwan = await q(admin.from("trips").select("end_date").eq("user_id", user("trip-ended").id).eq("name", "Taiwan").single());
  expect(taiwan.end_date).toBe(iso(-1));
});

// Task 8c's accounts.
test("category-over: Eating out & Socialising is £12.40 over (£172.40 of £160), the budget not (D1o)", async ({ page, baseURL }) => {
  await signIn(page, baseURL!, "category-over");
  await page.goto("/budget");
  await expect(page.getByText(en.budget.over("£12.40")).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(en.budget.categoriesOver(1)).filter({ visible: true }).first()).toBeVisible();
});

test("part-cover and nothing-to-cover have no savings; nothing-to-cover has nothing left in any category (D13p, D10n)", async () => {
  for (const name of ["part-cover", "nothing-to-cover"] as const) {
    expect(await q(admin.from("funds").select("id").eq("user_id", user(name).id))).toEqual([]);
  }
});

test("nothing-to-cover: D10n says it comes off the next budget, with no Move money", async ({ page, baseURL }) => {
  await signIn(page, baseURL!, "nothing-to-cover");
  await page.goto("/budget");
  await expect(page.getByText(en.budget.nothingToMove("£84.20")).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: en.budget.moveMoney })).toHaveCount(0);
});

test("starts-short: the last budget's £84.20 overspend comes off this one (ST1c)", async () => {
  const rows = await q(admin.from("carry_adjustments").select("amount_pence, reason").eq("user_id", user("starts-short").id).eq("reason", "overspend"));
  expect(rows).toEqual([{ amount_pence: -8420, reason: "overspend" }]);
});

test("saved-last-budget: £50 went to savings in the last budget, £323.83 carried (D8s)", async () => {
  const id = user("saved-last-budget").id;
  expect(await q(admin.from("carry_adjustments").select("amount_pence").eq("user_id", id).eq("reason", "to_fund"))).toEqual([{ amount_pence: -5000 }]);
  const carried = await q(admin.from("leftover_movements").select("amount_pence").eq("user_id", id).eq("kind", "leftover"));
  expect(carried).toEqual([{ amount_pence: 32383 }]);
});

test("moved-payday: the budget starts on a Friday, two days before its Sunday payday (D8m)", async () => {
  const p = await q(admin.from("budget_periods").select("start_date").eq("user_id", user("moved-payday").id).single());
  expect(new Date(`${p.start_date}T00:00:00Z`).getUTCDay()).toBe(5);
});
