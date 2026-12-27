import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { rx } from "./audit/say";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";

// Sheets, switches, pressing and ⋯ menus really move (R143 to R146), frame by frame at phone width, and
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
