import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";

// The app's nav (R80, MX7): with reduced motion nothing slides, pops or squeezes; on the rail the + menu
// opens under Add expense. E2E_SHOTS=<folder> also saves the nav on the phone and the rail, menu shut and
// open, for the before-and-after of a nav change.

const stack = localStack();
let admin: SupabaseClient;
let user: SeededUser | undefined;

const now = new Date();
const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);

test.beforeAll(async () => {
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  user = await seedSignedInUser(stack!, admin);
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const done = await client.rpc("complete_onboarding", {
    p_start_day: 1,
    p_start: monthStart,
    p_end: monthEnd,
    p_income_pence: 300000,
    p_savings_pence: 0,
    p_categories: [{ name: "Grocery", kind: "need", amount_pence: 40000 }],
    p_funds: [],
  });
  if (done.error) throw done.error;
  await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", user.id);
});

test.afterAll(async () => {
  if (user) await admin.auth.admin.deleteUser(user.id);
});

async function signIn(page: Page, baseURL: string) {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL })));
}

const shot = async (page: Page, name: string) => {
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/nav-${name}.png` });
};

test("with reduced motion the tab pill doesn't slide, the new icon doesn't pop and nothing buzzes", async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const w = window as unknown as { buzzes: number };
    w.buzzes = 0;
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: () => ((w.buzzes += 1), true) });
  });
  await signIn(page, baseURL!);
  await page.goto("/budget");
  const nav = page.getByRole("navigation", { name: en.shell.mainNav });
  await nav.getByRole("link", { name: en.shell.tabs.expenses }).click();
  await expect(page).toHaveURL(/\/expenses$/);
  const motion = await nav.evaluate((el) => {
    const pill = el.querySelector("[data-tab-pill]");
    const pop = el.querySelector("[aria-current=page] [data-tab-pop]");
    const press = el.querySelector("[aria-current=page]");
    const ms = (v: string) => Math.max(...v.split(",").map((s) => parseFloat(s) * (s.includes("ms") ? 1 : 1000)));
    return {
      slide: pill ? ms(getComputedStyle(pill).transitionDuration) : 0,
      pop: pop ? getComputedStyle(pop).animationName : "none",
      press: press ? ms(getComputedStyle(press).transitionDuration) : 0,
    };
  });
  expect(motion).toEqual({ slide: 0, pop: "none", press: 0 });
  expect(await page.evaluate(() => (window as unknown as { buzzes: number }).buzzes)).toBe(0);
});

test("the nav on the phone: shut, and with the + menu open", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses");
  await page.waitForLoadState("networkidle");
  await shot(page, "phone");
  await page.getByRole("button", { name: en.shell.addExpense }).click();
  await expect(page.getByRole("group", { name: en.voice.menu })).toBeVisible();
  await shot(page, "phone-open");
  await page.getByRole("button", { name: en.common.close }).click();
  await expect(page.getByRole("group", { name: en.voice.menu })).toHaveCount(0);
});

test("on the rail, the + menu opens under Add expense and Add expense closes it", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, baseURL!);
  await page.goto("/expenses/new");
  await expect(page.getByRole("button", { name: en.expenseForm.saveShort })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const nav = page.getByRole("navigation", { name: en.shell.mainNav });
  await expect(nav.getByRole("button", { name: en.shell.addExpense })).toBeVisible();
  await shot(page, "rail-add");
  await expect(nav.getByRole("link", { name: en.shell.tabs.expenses })).not.toHaveAttribute("aria-current", "page");
  const add = nav.getByRole("button", { name: en.shell.addExpense });
  await add.click();
  const menu = page.getByRole("group", { name: en.voice.menu });
  await expect(menu).toBeVisible();
  await shot(page, "rail-open");
  const [button, links] = [await add.boundingBox(), await menu.boundingBox()];
  expect(links!.y).toBeGreaterThanOrEqual(button!.y + button!.height);
  expect(links!.x).toBeLessThan(button!.x + button!.width);
  await add.click();
  await expect(menu).toHaveCount(0);
});
