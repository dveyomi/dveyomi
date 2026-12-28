import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";
import { slowAfter } from "./slowly";

// Every screen that used to open blank (R111): it shows itself at once, and no word on it moves when the rest arrives.

const stack = localStack();
let user: SeededUser | undefined;
const ids: Record<string, string> = {};

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 390, height: 844 } });
test.skip(!stack, STACK_MISSING);

test.beforeAll(async () => {
  const admin = adminClient(stack!);
  user = await seedSignedInUser(stack!, admin);
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const now = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const from = (days: number) => iso(new Date(now.getTime() + days * 86_400_000));
  const day = (month: number, date: number) => iso(new Date(Date.UTC(now.getUTCFullYear(), month, date)));
  const must = <T>(r: { data: T; error: unknown }): T => {
    if (r.error) throw r.error;
    return r.data;
  };
  const add = async (table: string, row: Record<string, unknown>) => (must(await client.from(table).insert(row).select("id").single()) as { id: string }).id;
  const idOf = async (table: string, name: string) => (must(await client.from(table).select("id").eq("name", name).single()) as { id: string }).id;
  // Last month's budget has ended with money left, so there is a review; this month's starts when the app opens.
  must(
    await client.rpc("complete_onboarding", {
      p_start_day: 1,
      p_start: day(now.getUTCMonth() - 1, 1),
      p_end: day(now.getUTCMonth(), 0),
      p_income_pence: 200000,
      p_savings_pence: 30000,
      p_categories: ["Grocery", "Shopping", "Transport"].map((name) => ({ name, kind: "need", amount_pence: 20000 })),
      p_funds: [{ name: "Rainy day", amount_pence: 30000, already_saved_pence: 10000 }],
    }),
  );
  must(await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", user.id));
  ids.category = await idOf("categories", "Grocery");
  ids.fund = await idOf("funds", "Rainy day");
  must(await client.from("funds").update({ target_pence: 50000 }).eq("id", ids.fund));
  must(await client.from("fund_movements").insert({ fund_id: ids.fund, date: from(0), kind: "contribution", amount_pence: 2500 }));
  ids.debt = await add("debts", { name: "Clearpay", owed_pence: 20000, monthly_pence: 5000 });
  ids.paid = await add("debts", { name: "Old card", owed_pence: 1000 });
  ids.trip = await add("trips", { name: "Taiwan", start_date: from(-5), end_date: from(20) });
  ids.over = await add("trips", { name: "Japan", start_date: from(-60), end_date: from(-50) });
  ids.stop = await add("trip_stops", { trip_id: ids.trip, place: "Taipei", start_date: from(-5), end_date: from(3) });
  await add("cash_withdrawals", { date: from(-1), currency: "TWD", local_amount: 250000, home_amount: 5900, trip_id: ids.trip });
  await add("cash_withdrawals", { date: from(-55), currency: "JPY", local_amount: 500000, home_amount: 2600, trip_id: ids.over });
  must(
    await client.from("transactions").insert([
      { name: "New coat", category_id: await idOf("categories", "Shopping"), debt_id: null, amount_pence: 25000, date: from(0) },
      { name: "Card payment", category_id: ids.category, debt_id: ids.debt, amount_pence: 2500, date: from(0) },
      { name: "Last payment", category_id: ids.category, debt_id: ids.paid, amount_pence: 1000, date: from(0) },
      { name: "Flights", category_id: ids.category, debt_id: null, amount_pence: 30000, date: from(-20) },
    ]),
  );
});

test.afterAll(async () => {
  if (user) await adminClient(stack!).auth.admin.deleteUser(user.id);
});

type Spot = { text: string; y: number };

/** Every word on the screen (and what is typed in its fields), with where it sits. */
const spots = (page: Page): Promise<Spot[]> =>
  page.evaluate(() => {
    const out: { text: string; y: number }[] = [];
    const seen = (el: Element) => el.checkVisibility({ visibilityProperty: true }) && !el.closest(".sr-only, nav, [role='dialog']") && el.getBoundingClientRect().height > 1;
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = n.textContent!.trim();
      if (text.length < 2 || !seen(n.parentElement!)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      out.push({ text, y: Math.round(range.getBoundingClientRect().top) });
    }
    return out;
  });

const busy = (page: Page) => page.locator('[aria-busy="true"][inert]').filter({ visible: true });

type Router = { push: (to: string) => void; prefetch: (to: string) => void };
const go = (page: Page, how: keyof Router, to: string) =>
  page.evaluate(([k, path]) => (window as unknown as { next: { router: Router } }).next.router[k as keyof Router](path), [how, to]);

const screens: [name: string, path: () => string][] = [
  ["new category", () => "/budget/categories/new"],
  ["edit category", () => `/budget/${ids.category}/edit`],
  ["new fund", () => "/budget/funds/new"],
  ["edit fund", () => `/budget/funds/${ids.fund}/edit`],
  ["fund", () => `/budget/funds/${ids.fund}`],
  ["turn a fund into a trip", () => `/budget/funds/${ids.fund}/trip`],
  ["new debt", () => "/budget/debts/new"],
  ["edit debt", () => `/budget/debts/${ids.debt}/edit`],
  ["debt", () => `/budget/debts/${ids.debt}`],
  ["paid off", () => "/budget/debts/paid-off"],
  ["edit budget", () => "/budget/edit"],
  ["cover the overspend", () => "/budget/cover"],
  ["move to funds", () => "/budget/move"],
  ["review", () => "/review"],
  ["split it", () => "/review/split"],
  ["take out cash", () => "/expenses/cash/new"],
  ["leftover trip cash", () => `/expenses/trips/${ids.over}/cash`],
  ["trips", () => "/expenses/trips"],
  ["new trip", () => "/expenses/trips/new"],
  ["edit trip", () => `/expenses/trips/${ids.trip}/edit`],
  ["paid before the trip", () => `/expenses/trips/${ids.trip}/before`],
  ["a stop", () => `/expenses/trips/${ids.trip}/stops/${ids.stop}`],
  ["add by voice", () => "/expenses/voice"],
  ["account", () => "/settings/account"],
  ["budget dates", () => "/settings/dates"],
  ["import", () => "/settings/import"],
];

for (const [name, path] of screens) {
  test(`${name}: opens with its own words, and none of them moves`, async ({ page, baseURL }, info) => {
    // Edit budget keeps the room its Left over row had when it was last open here.
    if (name === "edit budget") await page.addInitScript(() => localStorage.setItem("pocket.planRows", "1"));
    await slowAfter(page, user!, baseURL!, "/expenses", 1200);
    await go(page, "prefetch", path());
    await page.waitForTimeout(500);
    await go(page, "push", path());
    await expect(busy(page)).toBeVisible({ timeout: 1000 });
    await page.waitForTimeout(700); // the slide in, and the shapes' own wait
    const before = await spots(page);
    await page.screenshot({ path: info.outputPath("loading.png") });
    await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });
    await page.waitForTimeout(150);
    expect(new URL(page.url()).pathname).toBe(path());
    const after = await spots(page);
    await page.screenshot({ path: info.outputPath("loaded.png") });
    expect(before.length).toBeGreaterThan(0);
    // The nearest of the same words: a list can hold one twice.
    const moved = before.flatMap((b) => {
      const by = after.filter((a) => a.text === b.text).map((a) => a.y - b.y).sort((x, y) => Math.abs(x) - Math.abs(y))[0];
      return by !== undefined && Math.abs(by) > 2 ? [`${b.text}: ${by}`] : [];
    });
    // Only a server with no voice key says so, above the box (a developer's, never the live app's).
    const noKey = after.some((a) => a.text === en.voice.notSetUp);
    expect(noKey ? [] : moved).toEqual([]);
  });
}

test("language and currency, which has nothing to wait for, opens whole", async ({ page, baseURL }) => {
  await slowAfter(page, user!, baseURL!, "/expenses", 1200);
  await go(page, "prefetch", "/settings/language");
  await page.waitForTimeout(500);
  await go(page, "push", "/settings/language");
  await expect(page.getByRole("heading", { name: en.prefs.languageCurrency, level: 1 }).filter({ visible: true })).toBeVisible({ timeout: 1000 });
});

test("a withdrawal shows its amounts from its row", async ({ page, baseURL }) => {
  await slowAfter(page, user!, baseURL!, "/expenses/cash", 1200);
  await page.locator('a[href^="/expenses/cash/"]:not([href*="/new"])').filter({ visible: true }).first().click();
  await expect(page.locator('input[inputmode="decimal"]').filter({ visible: true }).first()).toHaveValue(/2,?500/, { timeout: 1000 });
  await expect(busy(page)).toHaveCount(0, { timeout: 15_000 });
});
