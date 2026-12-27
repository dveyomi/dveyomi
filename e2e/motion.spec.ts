import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { rx } from "./audit/say";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";

// Sheets, switches, pressing, ⋯ menus and what changed after an expense really move (R143 to R150), frame by frame at phone width, and
// don't with reduced motion. Class names alone can't show that: see the design-system rules on motion.

const stack = localStack();
let user: SeededUser | undefined;

test.use({ viewport: { width: 390, height: 844 }, hasTouch: false });
test.skip(!stack, STACK_MISSING);

test.beforeAll(async () => {
  const admin = adminClient(stack!);
  user = await seedSignedInUser(stack!, admin);
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const now = new Date();
  const day = (month: number, date: number) => new Date(Date.UTC(now.getUTCFullYear(), month, date)).toISOString().slice(0, 10);
  const done = await client.rpc("complete_onboarding", {
    p_start_day: 1,
    p_start: day(now.getUTCMonth(), 1),
    p_end: day(now.getUTCMonth() + 1, 0),
    p_income_pence: 200000,
    p_savings_pence: 0,
    p_categories: [{ name: "Grocery", kind: "need", amount_pence: 20000 }],
    p_funds: [{ name: "Rainy day", amount_pence: 0, already_saved_pence: 10000 }],
  });
  if (done.error) throw done.error;
  await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", user.id);
});

test.afterAll(async () => {
  if (user) await adminClient(stack!).auth.admin.deleteUser(user.id);
});

async function openSaving(page: Page, baseURL: string) {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL })));
  await page.goto("/budget?tab=saving");
  await expect(page.getByRole("button", { name: rx(en.saving.moreFor("Rainy day"), "start") }).first()).toBeVisible();
  // Ready to answer a tap, and nothing still arriving.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
}

/** Runs `act` and reads `selector` on every frame for `ms`: its left, top and width, null while it isn't there. */
async function frames(page: Page, selector: string, act: () => Promise<unknown>, ms = 700) {
  const reading = page.evaluate(
    ([sel, time]) =>
      new Promise<({ x: number; y: number; w: number } | null)[]>((resolve) => {
        const out: ({ x: number; y: number; w: number } | null)[] = [];
        const start = performance.now();
        const read = () => {
          const el = [...document.querySelectorAll(sel as string)].find((e) => e.getClientRects().length > 0);
          const r = el?.getBoundingClientRect();
          out.push(r ? { x: r.x, y: r.y, w: r.width } : null);
          if (performance.now() - start < (time as number)) requestAnimationFrame(read);
          else resolve(out);
        };
        read();
      }),
    [selector, ms] as const,
  );
  await act();
  return reading;
}

const different = (values: (number | undefined)[]) => new Set(values.filter((v) => v !== undefined).map((v) => Math.round(v!))).size;

test("a sheet rises from below and slides back down, with no gap under it", async ({ page, baseURL }) => {
  await openSaving(page, baseURL!);
  const more = page.getByRole("button", { name: rx(en.saving.moreFor("Rainy day"), "start") }).first();
  await more.click();
  const up = await frames(page, "[role=dialog]", () => page.getByRole("menuitem", { name: en.saving.addMoney }).click());
  const tops = up.filter((f) => f !== null).map((f) => f!.y);
  const rest = tops.at(-1)!;
  expect(tops[0]).toBeGreaterThan(rest + 40);
  expect(different(tops)).toBeGreaterThan(4);
  // The spring lifts it a little past its place; what shows under it then is its own white.
  expect(Math.min(...tops)).toBeLessThan(rest);
  expect(Math.min(...tops)).toBeGreaterThan(rest - 64);
  const shot = process.env.E2E_SHOTS;
  if (shot) await page.screenshot({ path: `${shot}/motion-sheet.png` });

  const down = await frames(page, "[data-leaving] > :last-child", () => page.keyboard.press("Escape"));
  const leaving = down.filter((f) => f !== null).map((f) => f!.y);
  expect(different(leaving)).toBeGreaterThan(3);
  expect(leaving.at(-1)!).toBeGreaterThan(rest + 40);
  expect(down.at(-1)).toBeNull();
});

test("a switch's pill slides, a ⋯ menu grows, and a button shrinks under the finger", async ({ page, baseURL }) => {
  await openSaving(page, baseURL!);
  const pill = await frames(page, "[role=radiogroup] [data-pill]", () => page.getByRole("radio", { name: rx(en.budget.tabs.spending, "start") }).click());
  const lefts = pill.map((f) => f?.x);
  expect(lefts[0]!).toBeGreaterThan(lefts.at(-1)! + 60);
  expect(different(lefts)).toBeGreaterThan(4);
  await page.getByRole("radio", { name: rx(en.budget.tabs.saving, "start") }).click();
  await page.waitForTimeout(400);

  const more = page.getByRole("button", { name: rx(en.saving.moreFor("Rainy day"), "start") }).first();
  const menu = (await frames(page, "[role=menu]", () => more.click())).filter((f) => f !== null).map((f) => f!.w);
  expect(menu[0] / menu.at(-1)!).toBeLessThan(0.99);
  expect(menu[0] / menu.at(-1)!).toBeGreaterThan(0.91);
  await page.keyboard.press("Escape");

  const box = (await more.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  expect((await more.boundingBox())!.width / box.width).toBeCloseTo(0.97, 2);
  await page.mouse.up();
});

test("with reduced motion nothing moves and no copy is left", async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openSaving(page, baseURL!);
  const pill = await frames(page, "[role=radiogroup] [data-pill]", () => page.getByRole("radio", { name: rx(en.budget.tabs.spending, "start") }).click(), 400);
  expect(different(pill.map((f) => f?.x))).toBe(2);
  await page.getByRole("radio", { name: rx(en.budget.tabs.saving, "start") }).click();
  await page.getByRole("button", { name: rx(en.saving.moreFor("Rainy day"), "start") }).first().click();
  const up = await frames(page, "[role=dialog]", () => page.getByRole("menuitem", { name: en.saving.addMoney }).click(), 400);
  expect(different(up.map((f) => f?.y))).toBe(1);
  const copy = await frames(page, "[data-leaving]", () => page.keyboard.press("Escape"), 400);
  expect(copy.every((f) => f === null)).toBe(true);
});

test("after adding an expense its row is tinted once, then Budget's bar and amount move to their new values", async ({ page, baseURL }) => {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL! })));
  await page.goto("/budget");
  const bar = "main section [data-fill].animate-bar-move";
  const left = page.getByText("£2,000.00", { exact: true }).filter({ visible: true }).first();
  await expect(left).toBeVisible();
  await page.waitForLoadState("networkidle");

  // Through the app, not by address: what you last saw is kept in memory.
  await page.getByRole("button", { name: en.voice.menu }).filter({ visible: true }).click();
  await page.getByRole("link", { name: en.voice.manually }).filter({ visible: true }).click();
  await page.locator("input[inputmode=decimal]").filter({ visible: true }).fill("500");
  await page.getByRole("group", { name: en.expenseForm.category }).getByRole("button", { name: /Grocery/ }).click();
  await page.getByPlaceholder(en.expenseForm.whatWasIt).fill("Big shop");
  await page.getByRole("button", { name: en.expenseForm.saveShort, exact: true }).filter({ visible: true }).click();

  const row = page.locator("[data-expense-row].row-added").filter({ visible: true });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Big shop");
  expect(await row.evaluate((el) => getComputedStyle(el, "::before").animationName)).toBe("row-added");
  expect(page.url()).not.toContain("#");
  // Below the calendar: still tinted when you scroll down to it.
  await page.waitForTimeout(2000);
  await expect(row).toHaveCount(1);
  await row.scrollIntoViewIfNeeded();
  await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/motion-new-row.png` });
  await expect(row).toHaveCount(0);

  const budget = page.getByRole("navigation", { name: en.shell.mainNav }).getByRole("link", { name: en.shell.tabs.budget });
  const [widths, old] = await Promise.all([
    frames(page, bar, async () => undefined, 2500),
    frames(page, "main [data-leaving]", () => budget.click(), 2500),
  ]);
  await expect(page.getByText("£1,500.00", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  const moved = widths.filter((f) => f !== null).map((f) => f!.w);
  expect(different(moved)).toBeGreaterThan(4);
  expect(moved.at(-1)!).toBeGreaterThan(moved[0] + 40);
  // The old amount was there for a moment, in its place, and has gone.
  expect(old.some((f) => f !== null)).toBe(true);
  expect(old.at(-1)).toBeNull();
});

test("a screen slides in from the right and back out, only on a tap that opens or closes one", async ({ page, baseURL }) => {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL! })));
  // Every slide the browser really runs: what each whole-page picture does, and whether it can be seen.
  await page.addInitScript(() => {
    const w = window as unknown as { slides: string[] };
    w.slides = [];
    const start = Document.prototype.startViewTransition;
    Document.prototype.startViewTransition = function (this: Document, how) {
      const slide = start.call(this, how);
      void slide.ready.then(() => {
        const names = document.getAnimations().flatMap((a) => {
          const on = (a.effect as KeyframeEffect).pseudoElement ?? "";
          return on.includes("(root)") && a instanceof CSSAnimation && a.animationName.startsWith("screen-") ? [`${on.includes("new") ? "new" : "old"} ${a.animationName}`] : [];
        });
        const seen = getComputedStyle(document.documentElement, "::view-transition-group(root)").opacity;
        w.slides.push(`${names.sort().join(", ")}, seen ${seen}`);
      });
      return slide;
    };
  });
  const slides = async (act: () => Promise<unknown>) => {
    await page.evaluate(() => ((window as unknown as { slides: string[] }).slides = []));
    await act();
    await page.waitForTimeout(1200);
    return page.evaluate(() => (window as unknown as { slides: string[] }).slides);
  };
  const IN = ["new screen-right, old screen-aside-out, seen 1"];
  const BACK = ["new screen-aside, old screen-right-out, seen 1"];
  await page.goto("/budget");
  await page.waitForLoadState("networkidle");
  // Loading a page never slides, or holds the page up for one.
  expect(await page.evaluate(() => (window as unknown as { slides: string[] }).slides)).toEqual([]);
  const nav = page.getByRole("navigation", { name: en.shell.mainNav });
  const trips = page.getByRole("link", { name: en.overview.trips, exact: true }).filter({ visible: true }).first();

  expect(await slides(() => nav.getByRole("link", { name: en.shell.tabs.expenses }).click())).toEqual([]);
  expect(await slides(() => trips.click())).toEqual(IN);
  expect(await slides(() => page.getByRole("link", { name: en.common.back }).filter({ visible: true }).click())).toEqual(BACK);
  // The browser's back is what an iPhone's swipe does: that has its own slide, so ours must not follow it.
  expect(await slides(() => trips.click())).toEqual(IN);
  expect(await slides(() => page.goBack())).toEqual([]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await slides(() => trips.click())).toEqual([]);
});
