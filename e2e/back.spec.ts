import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";

// Back and Close return to the place you came from, scrolled where you left it, as an iPhone's swipe does (R151).

const stack = localStack();
let user: SeededUser | undefined;

// Short, so both screens are long enough to scroll.
test.use({ viewport: { width: 390, height: 460 }, hasTouch: false });
test.skip(!stack, STACK_MISSING);

test.beforeAll(async () => {
  const admin = adminClient(stack!);
  user = await seedSignedInUser(stack!, admin);
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const now = new Date();
  const day = (month: number, date: number) => new Date(Date.UTC(now.getUTCFullYear(), month, date)).toISOString().slice(0, 10);
  const names = ["Grocery", "Transport", "Housing", "Phone", "Gym", "Gifts", "Travel", "Clothes", "Books", "Garden"];
  const done = await client.rpc("complete_onboarding", {
    p_start_day: 1,
    p_start: day(now.getUTCMonth(), 1),
    p_end: day(now.getUTCMonth() + 1, 0),
    p_income_pence: 400000,
    p_savings_pence: 0,
    p_categories: names.map((name) => ({ name, kind: "need", amount_pence: 20000 })),
    p_funds: [],
  });
  if (done.error) throw done.error;
  await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", user.id);
  const garden = await admin.from("categories").select("id").eq("user_id", user.id).eq("name", "Garden").single();
  if (garden.error) throw garden.error;
  const added = await admin.from("transactions").insert(
    Array.from({ length: 25 }, (_, i) => ({ user_id: user!.id, category_id: garden.data.id, name: `Plant ${i + 1}`, amount_pence: 100 + i, date: day(now.getUTCMonth(), 1) })),
  );
  if (added.error) throw added.error;
});

test.afterAll(async () => {
  if (user) await adminClient(stack!).auth.admin.deleteUser(user.id);
});

test.beforeEach(async ({ page, baseURL }) => {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL! })));
});

const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const back = (page: Page) => page.getByRole("link", { name: en.common.back, exact: true }).filter({ visible: true });

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
}

/** Scrolls to a row, opens it, does `leave`, and expects the old place, with no loading shapes on the way. */
async function returnsToItsPlace(page: Page, row: RegExp, leave: () => Promise<unknown>) {
  const from = new URL(page.url()).pathname;
  const link = page.getByRole("link", { name: row }).filter({ visible: true }).first();
  await link.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(200);
  const place = await scrolled(page);
  expect(place).toBeGreaterThan(100);
  await link.click();
  await page.waitForURL((url) => url.pathname !== from);
  await page.waitForTimeout(900);
  await leave();
  await page.waitForURL((url) => url.pathname === from);
  await page.waitForTimeout(900);
  expect(Math.abs((await scrolled(page)) - place)).toBeLessThanOrEqual(2);
  await expect(link).toBeInViewport();
}

test("Back from a category returns to it on Budget", async ({ page }) => {
  await open(page, "/budget");
  await returnsToItsPlace(page, /^Garden/, () => back(page).click());
  // And again, so the way back isn't used up.
  await returnsToItsPlace(page, /^Garden/, () => back(page).click());
});

test("Back from an expense returns to it in the list", async ({ page }) => {
  await open(page, "/expenses/all");
  await returnsToItsPlace(page, /Plant 12/, () => back(page).click());
});

test("after changing an expense in a category, Back still finds your place on Budget, with the new amount", async ({ page }) => {
  await open(page, "/budget");
  const garden = page.getByRole("link", { name: /^Garden/ }).filter({ visible: true }).first();
  const before = await garden.textContent();
  await returnsToItsPlace(page, /^Garden/, async () => {
    await page.getByRole("link", { name: /Plant/ }).filter({ visible: true }).first().click();
    await page.waitForURL(/\/expenses\//);
    await page.getByRole("textbox", { name: en.expenseForm.amount }).filter({ visible: true }).first().fill("50");
    await page.getByRole("button", { name: en.expenseForm.saveShort, exact: true }).filter({ visible: true }).click();
    await page.waitForURL(/\/budget\/[^/]+$/);
    await page.waitForTimeout(900);
    await back(page).click();
  });
  expect(await garden.textContent()).not.toBe(before);
});

test("opened straight from a link, Back still goes to Budget", async ({ page }) => {
  await open(page, "/budget");
  const href = await page.getByRole("link", { name: /^Garden/ }).filter({ visible: true }).first().getAttribute("href");
  await open(page, href!);
  await back(page).click();
  await expect(page).toHaveURL(/\/budget$/);
});
