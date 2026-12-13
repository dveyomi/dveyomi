import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";

// Layout check at phone width (390px): on every main screen, and with the common
// sheets and menus open, nothing spills out of its box or past the screen edge.
// Catches text that won't wrap (e.g. an explainer inheriting no-wrap from its label).

const stack = localStack();
let admin: SupabaseClient;
let user: SeededUser | undefined;

const iso = (daysFromToday: number) => new Date(Date.now() + daysFromToday * 86_400_000).toISOString().slice(0, 10);
// This calendar month is the budget (start day 1), so today always falls inside it.
const now = new Date();
const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);

/** A set-up budget with long category names and a few expenses, so screens show real content. */
async function seedBudget(u: SeededUser) {
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(u.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const categories: [string, "need" | "want", number][] = [
    ["Grocery", "need", 20000],
    ["Housing", "need", 120000],
    ["Transport", "need", 15000],
    ["Eating out & Socialising", "want", 25000],
    ["Grooming & personal care", "want", 2000],
  ];
  const done = await client.rpc("complete_onboarding", {
    p_start_day: 1,
    p_start: monthStart,
    p_end: monthEnd,
    p_income_pence: 428623,
    p_savings_pence: 0,
    p_categories: categories.map(([name, kind, amount_pence]) => ({ name, kind, amount_pence })),
    p_funds: [],
  });
  if (done.error) throw done.error;
  await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id);
  const { data: rows } = await client.from("categories").select("id,name");
  const id = (name: string) => rows!.find((r) => r.name === name)!.id;
  const spent: [string, string, number, string][] = [
    ["Waitrose", "Grocery", 3650, iso(0)],
    ["Dinner with friends at the night market", "Eating out & Socialising", 4200, iso(0)],
    ["TfL", "Transport", 850, now.getUTCDate() > 1 ? iso(-1) : iso(0)],
    // A five-figure month, so the total in the middle of the analytics donut is long.
    ["Rent and deposit for the new flat", "Housing", 1234567, iso(0)],
  ];
  const added = await client.from("transactions").insert(spent.map(([name, cat, amount_pence, date]) => ({ name, category_id: id(cat), amount_pence, date })));
  if (added.error) throw added.error;
}

test.beforeAll(async () => {
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  user = await seedSignedInUser(stack!, admin);
  await seedBudget(user);
});

test.afterAll(async () => {
  if (user) await admin.auth.admin.deleteUser(user.id);
});

/**
 * Text that leaves its visible box (the nearest parent with a background or border:
 * a card, sheet, note or pill) or the screen. Ignores text clipped on purpose
 * (truncated with …, or in a row that scrolls sideways).
 */
async function overflowing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const isBox = (e: Element) => {
      const st = getComputedStyle(e);
      const bg = st.backgroundColor !== "rgba(0, 0, 0, 0)" && st.backgroundColor !== "transparent";
      return bg || parseFloat(st.borderLeftWidth) > 0 || parseFloat(st.borderRightWidth) > 0;
    };
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? "").trim();
      const parent = node.parentElement;
      if (!text || !parent) continue;
      let clipped = false;
      let box: Element | null = null;
      for (let e: Element | null = parent; e && e !== document.body; e = e.parentElement) {
        const st = getComputedStyle(e);
        if (st.display === "none" || st.visibility === "hidden" || st.overflowX !== "visible" || e.classList.contains("sr-only")) {
          clipped = true;
          break;
        }
        if (!box && e !== parent && isBox(e)) box = e;
      }
      if (clipped) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const b = box?.getBoundingClientRect();
      for (const r of Array.from(range.getClientRects())) {
        if (r.width === 0) continue;
        const offScreen = r.right > width + 1 || r.left < -1;
        const outOfBox = b ? r.right > b.right + 1 || r.left < b.left - 1 : false;
        if (offScreen || outOfBox) {
          found.push(`"${text.replace(/\s+/g, " ").slice(0, 60)}" ${offScreen ? "goes off screen" : "leaves its box"}`);
          break;
        }
      }
    }
    return found;
  });
}

async function signIn(page: Page, baseURL: string) {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL })));
}

const screens = [
  "/budget",
  "/budget?tab=saving",
  "/budget/categories/new",
  "/expenses",
  "/expenses?view=analytics",
  "/expenses/all",
  "/expenses/new",
  "/expenses/voice",
  "/settings",
];

for (const path of screens) {
  test(`nothing spills out on ${path}`, async ({ page, baseURL }) => {
    await signIn(page, baseURL!);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname, "the screen itself, not a redirect").toBe(path.split("?")[0]);
    expect(await overflowing(page)).toEqual([]);
  });
}

test("nothing spills out of the safe-to-spend explainer", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/budget");
  await page.getByRole("button", { name: "What safe to spend means" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
});

test("nothing spills out of the + menu or a tapped day", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses");
  await page.locator('[aria-current="date"]').click();
  expect(await overflowing(page)).toEqual([]);
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByRole("link", { name: "Add by voice" })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
});

/**
 * Text drawn in the middle of a donut that crosses onto the ring. The layout check
 * above can't see this: the text stays inside its card, it just covers the chart.
 */
async function textOnRing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const hole of Array.from(document.querySelectorAll("[data-donut-hole]"))) {
      const svg = hole.parentElement!.querySelector("svg")!.getBoundingClientRect();
      const cx = svg.left + svg.width / 2;
      const cy = svg.top + svg.height / 2;
      // The ring's inner edge: radius 40 minus half of the 12-wide stroke, in a 100-wide box.
      const inner = (34 / 100) * svg.width;
      const walker = document.createTreeWalker(hole, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = (node.textContent ?? "").trim();
        if (!text) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        // Text cut short with … is only drawn inside its own box.
        const t = range.getBoundingClientRect();
        const box = node.parentElement!.getBoundingClientRect();
        const r = { left: Math.max(t.left, box.left), right: Math.min(t.right, box.right), top: t.top, bottom: t.bottom };
        const corners = [
          [r.left, r.top],
          [r.right, r.top],
          [r.left, r.bottom],
          [r.right, r.bottom],
        ];
        if (corners.some(([x, y]) => Math.hypot(x - cx, y - cy) > inner)) found.push(`"${text}" crosses the ring`);
      }
    }
    return found;
  });
}

test("the donut's centre text stays inside the ring, with a five-figure total", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses?view=analytics");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("[data-donut-hole]")).toHaveCount(1);
  await expect(page.locator("[data-donut-hole]")).toContainText("£12,");
  expect(await textOnRing(page)).toEqual([]);
});

test("tapping a category in analytics focuses it in place, and its centre text stays inside the ring", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses?view=analytics");
  const row = page.getByRole("list", { name: "Categories" }).getByRole("button", { name: /Eating out & Socialising/ });
  await row.click();
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/expenses\?view=analytics$/);
  const hole = page.locator("[data-donut-hole]");
  await expect(hole).toContainText("Eating out & Socialising");
  await expect(hole).toContainText("% of spending");
  // The longest name and the five-figure category both stay inside the hole.
  expect(await textOnRing(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);
  await page.getByRole("list", { name: "Categories" }).getByRole("button", { name: /Housing/ }).click();
  await expect(hole).toContainText("£12,");
  expect(await textOnRing(page)).toEqual([]);
});
