import { expect, test, type Locator, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";

// No screen opens blank (R111): with the server slowed down, a tapped row's screen shows what the row knew at
// once, and nothing moves when the rest arrives.

const stack = localStack();
let user: SeededUser | undefined;
const SLOW_MS = 2500;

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
  const day = (month: number, date: number) => iso(new Date(Date.UTC(now.getUTCFullYear(), month, date)));
  const must = <T>(r: { data: T; error: unknown }): T => {
    if (r.error) throw r.error;
    return r.data;
  };
  must(
    await client.rpc("complete_onboarding", {
      p_start_day: 1,
      p_start: day(now.getUTCMonth(), 1),
      p_end: day(now.getUTCMonth() + 1, 0),
      p_income_pence: 200000,
      p_savings_pence: 0,
      p_categories: ["Grocery", "Eating out & Socialising", "Subscription", "Entertainment", "Debts"].map((name) => ({ name, kind: "need", amount_pence: 20000 })),
      p_funds: [{ name: "Rainy day", amount_pence: 0, already_saved_pence: 10000 }],
    }),
  );
  must(await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", user.id));
  const idOf = async (name: string) => (must(await client.from("categories").select("id").eq("name", name).single()) as { id: string }).id;
  const cat = { id: await idOf("Grocery") };
  const debts = await idOf("Debts");
  // As a real account: on a trip today, a debt being paid off, and category names too long for two lines of pills.
  must(await client.from("trips").insert({ name: "Taiwan", start_date: iso(new Date(now.getTime() - 5 * 86_400_000)), end_date: iso(new Date(now.getTime() + 20 * 86_400_000)) }));
  const owed = must(await client.from("debts").insert({ name: "Clearpay", owed_pence: 20000 }).select("id").single()) as { id: string };
  must(
    await client.from("transactions").insert([
      { name: "Corner shop", category_id: cat.id, debt_id: null, amount_pence: 1250, date: iso(now) },
      { name: "Card payment", category_id: debts, debt_id: owed.id, amount_pence: 2500, date: iso(now) },
    ]),
  );
  const starts = iso(new Date(now.getTime() + 40 * 86_400_000));
  const rule = must(await client.from("recurring_rules").insert({ name: "Film club", category_id: cat.id, frequency: "monthly", anchor_date: starts }).select("id").single()) as { id: string };
  must(await client.from("recurring_prices").insert({ rule_id: rule.id, amount_pence: 1099, effective_from: starts }));
});

test.afterAll(async () => {
  if (user) await adminClient(stack!).auth.admin.deleteUser(user.id);
});

/** Opens a list, lets what it loads ahead arrive, then makes every screen opened after it slow. */
async function slowAfter(page: Page, baseURL: string, path: string) {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL })));
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.route("**/*", async (route) => {
    const h = route.request().headers();
    if (h.rsc && !h["next-router-prefetch"]) await new Promise((r) => setTimeout(r, SLOW_MS));
    await route.continue();
  });
}

const amount = (page: Page) => page.locator('input[inputmode="decimal"]').filter({ visible: true });
const top = async (l: Locator) => Math.round((await l.boundingBox())!.y);

/** The same places before and after the form arrives. */
async function staysPut(page: Page, places: Locator[]) {
  await expect(page.locator('[aria-busy="true"][inert]').filter({ visible: true })).toBeVisible();
  const before = await Promise.all(places.map(top));
  await expect(page.locator('[aria-busy="true"][inert]').filter({ visible: true })).toHaveCount(0, { timeout: 15_000 });
  const after = await Promise.all(places.map(top));
  before.forEach((y, i) => expect(Math.abs(after[i] - y), `place ${i} moved from ${y} to ${after[i]}`).toBeLessThanOrEqual(2));
}

const words = (page: Page, text: string) => page.getByText(text, { exact: true }).filter({ visible: true }).first();
const { category, date, trip, paidFrom, notePlaceholder, intoFund } = en.expenseForm;
const note = (page: Page) => page.getByPlaceholder(notePlaceholder).filter({ visible: true });

for (const [name, value, places] of [
  ["Corner shop", "£12.50", [en.cash.card, category, date, trip, paidFrom]],
  ["Card payment", "£25", [en.cash.card, category, en.debts.whichDebt, date, trip, paidFrom]],
] as const) {
  test(`an expense (${name}) shows its name and amount at once, and nothing moves when the rest arrives`, async ({ page, baseURL }, info) => {
    await slowAfter(page, baseURL!, "/expenses");
    await page.locator("a[data-expense-row]", { hasText: name }).filter({ visible: true }).first().click();
    await expect(amount(page)).toHaveValue(new RegExp(`^${value}`), { timeout: 1000 });
    await expect(page.locator(`input[value="${name}"]`).filter({ visible: true })).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: info.outputPath("expense-loading.png") });
    await staysPut(page, [amount(page), ...places.map((x) => words(page, x))]);
    await page.screenshot({ path: info.outputPath("expense-loaded.png") });
  });
}

test("Add expense, on a trip, looks the same while it loads as when it has", async ({ page, baseURL }, info) => {
  await slowAfter(page, baseURL!, "/expenses");
  await page.getByRole("button", { name: en.shell.addExpense }).filter({ visible: true }).first().click();
  await page.getByRole("link", { name: en.voice.toTrip("Taiwan") }).filter({ visible: true }).first().click();
  await expect(words(page, trip)).toBeVisible({ timeout: 1000 });
  await page.screenshot({ path: info.outputPath("add-loading.png") });
  await staysPut(page, [amount(page), words(page, en.cash.card), words(page, category), words(page, date), words(page, trip), words(page, paidFrom), note(page)]);
  await page.screenshot({ path: info.outputPath("add-loaded.png") });
  // Long names never make a third line of pills (R43).
  const more = page.getByRole("button", { name: en.expenseForm.more }).filter({ visible: true }).first();
  expect((await top(more)) - (await top(words(page, category)))).toBeLessThan(90);
});

test("Saving looks the same while it loads as when it has", async ({ page, baseURL }) => {
  await slowAfter(page, baseURL!, "/expenses");
  // As a trip's Set aside link: loaded ahead, then tapped.
  type Router = { push: (to: string) => void; prefetch: (to: string) => void };
  const go = (how: keyof Router) => page.evaluate((k) => (window as unknown as { next: { router: Router } }).next.router[k]("/expenses/new?entry=saving"), how);
  await go("prefetch");
  await page.waitForTimeout(1000);
  await go("push");
  await expect(words(page, intoFund)).toBeVisible({ timeout: 1000 });
  await staysPut(page, [amount(page), words(page, intoFund), words(page, date), note(page)]);
});

test("a payment shows its name and amount at once, and nothing moves when the rest arrives", async ({ page, baseURL }, info) => {
  await slowAfter(page, baseURL!, "/expenses/recurring?tab=all");
  await page.getByRole("link", { name: /Film club/ }).filter({ visible: true }).first().click();
  await expect(amount(page)).toHaveValue("£10.99", { timeout: 1000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("payment-loading.png") });
  const f = en.recurring.form;
  await staysPut(page, [amount(page), page.getByText(f.howOften, { exact: true }).filter({ visible: true }).first(), page.getByText(f.paysOffDebt, { exact: true }).filter({ visible: true }).first()]);
  await page.screenshot({ path: info.outputPath("payment-loaded.png") });
});

test("New recurring payment looks the same while it loads as when it has", async ({ page, baseURL }, info) => {
  await slowAfter(page, baseURL!, "/expenses/recurring?tab=all");
  await page.getByRole("link", { name: en.recurring.addLabel }).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { name: en.recurring.form.newTitle }).filter({ visible: true })).toBeVisible({ timeout: 1000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("new-payment-loading.png") });
  await staysPut(page, [amount(page), words(page, en.recurring.form.nextPayment), words(page, en.recurring.form.howOften), words(page, en.recurring.form.explain)]);
});
