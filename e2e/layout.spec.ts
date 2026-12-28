import { expect, test, type Locator, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { enGB as en, zhTW, type Messages } from "../src/i18n/messages";
import { ANY, rx } from "./audit/say";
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
    p_funds: [
      { name: "Taiwan trip", amount_pence: 0, already_saved_pence: 124000 },
      { name: "Emergency savings", amount_pence: 0, already_saved_pence: 190000 },
    ],
  });
  if (done.error) throw done.error;
  await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id);
  await client.from("funds").update({ target_pence: 200000, target_date: iso(200) }).eq("name", "Taiwan trip");
  const { data: rows } = await client.from("categories").select("id,name");
  const id = (name: string) => rows!.find((r) => r.name === name)!.id;
  const spent: [string, string, number, string][] = [
    ["Waitrose", "Grocery", 3650, iso(0)],
    ["Dinner with friends at the night market", "Eating out & Socialising", 4200, iso(0)],
    ["TfL", "Transport", 850, now.getUTCDate() > 1 ? iso(-1) : iso(0)],
  ];
  const added = await client.from("transactions").insert(spent.map(([name, cat, amount_pence, date]) => ({ name, category_id: id(cat), amount_pence, date })));
  if (added.error) throw added.error;
  // Recurring payments due over the next days, so Coming up, days ahead and Recurring payments have content.
  const recurring: [string, string, number, string, "monthly" | "annually"][] = [
    ["Gym", "Eating out & Socialising", 3500, iso(2), "monthly"],
    ["Phone contract with a long name", "Housing", 2500, iso(4), "monthly"],
    ["Prime", "Grooming & personal care", 9500, iso(5), "annually"],
  ];
  // Debts (step 4): a Debts category, three debts, a payment linked to one.
  const debtsCat = await client.from("categories").insert({ name: "Debts", kind: "need" }).select("id").single();
  if (debtsCat.error) throw debtsCat.error;
  const debts = await client
    .from("debts")
    .insert([
      { name: "Clearpay · Zara", owed_pence: 24000, pay_by: iso(23) },
      { name: "Credit card with a long name", owed_pence: 120000, monthly_pence: 10000 },
      { name: "Owe Mum", owed_pence: 50000 },
    ])
    .select("id, name");
  if (debts.error) throw debts.error;
  const card = debts.data.find((d) => d.name.startsWith("Credit card"))!.id;
  const paid = await client.from("transactions").insert({ name: "Credit card payment", category_id: debtsCat.data.id, amount_pence: 22000, date: iso(0), debt_id: card });
  if (paid.error) throw paid.error;
  // Trips (step 5): one running now with a budget, its own money and a known cost; one coming up.
  const tripFund = await client.from("funds").insert({ name: "Japan and the Kansai region", kind: "trip", target_pence: 200000, target_date: iso(-9) }).select("id").single();
  if (tripFund.error) throw tripFund.error;
  const trips = await client
    .from("trips")
    .insert([
      { name: "Japan and the Kansai region", flag: "🇯🇵", start_date: iso(-9), end_date: iso(33), budget_pence: 200000, fund_id: tripFund.data.id },
      { name: "Lisbon", start_date: iso(60), end_date: iso(64) },
      { name: "Paris", flag: "🇫🇷", start_date: iso(-120), end_date: iso(-116) },
    ])
    .select("id, name");
  if (trips.error) throw trips.error;
  const cost = await client.from("trip_costs").insert({ trip_id: trips.data[0].id, name: "Flights", planned_pence: 60000, paid_pence: 50000, booked: true });
  if (cost.error) throw cost.error;
  // Spending on both trips, so the Expenses tab, Each day and How you paid have content.
  const tripSpend = await client.from("transactions").insert([
    { name: "Ramen near the station with a long name", category_id: id("Eating out & Socialising"), amount_pence: 1840, date: iso(-2) },
    { name: "Shinkansen", category_id: id("Transport"), amount_pence: 12800, date: iso(-5) },
    { name: "Hotel", category_id: id("Housing"), amount_pence: 23000, date: iso(-118) },
    { name: "Croissants", category_id: id("Eating out & Socialising"), amount_pence: 950, date: iso(-117) },
  ]);
  if (tripSpend.error) throw tripSpend.error;
  for (const [name, cat, amount_pence, anchor_date, frequency] of recurring) {
    const rule = await client.from("recurring_rules").insert({ name, category_id: id(cat), frequency, anchor_date }).select("id").single();
    if (rule.error) throw rule.error;
    const price = await client.from("recurring_prices").insert({ rule_id: rule.data.id, effective_from: anchor_date, amount_pence });
    if (price.error) throw price.error;
  }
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

/** Buttons, and form row labels, whose text runs onto a second line (both are one line; see the design rules). */
async function wrappedButtons(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    // Menu items too: a ⋯ item is a plain link, and "Move to another fund" wrapped unseen (audit 24 Dec).
    for (const el of document.querySelectorAll("button, a[class*='rounded-pill'], [role='menuitem'], [data-row-label], [data-badge]")) {
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || el.closest("[aria-hidden='true'], .sr-only")) continue;
      const text = (el.textContent ?? "").trim();
      if (!text) continue;
      // One text node laid out on two lines is a wrapped label; stacked pieces (icon over label, date over amount) are not.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) continue;
        // A card's description is a sentence, meant to wrap (ChoiceCards, C10s); its title is still checked.
        if (node.parentElement?.closest("[data-wraps]")) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const tops = Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => r.top);
        if (tops.some((t) => Math.abs(t - tops[0]) > 4)) {
          found.push(`"${text.slice(0, 40)}" wraps`);
          break;
        }
      }
    }
    return found;
  });
}

/**
 * Form row labels cut short with … (`data-row-label`, or the truncating text inside it): a picker
 * label that needs more takes PickerRow's wideLabel, never a cut label (docs/design-system-rules.md §3b).
 * Truncation isn't overflow, so `overflowing` can't see it.
 */
async function cutLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const label of document.querySelectorAll<HTMLElement>("[data-row-label]")) {
      if (label.getClientRects().length === 0 || label.closest("[aria-hidden='true'], .sr-only")) continue;
      for (const el of [label, ...label.querySelectorAll<HTMLElement>("*")]) {
        if (getComputedStyle(el).textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) {
          found.push(`"${(label.textContent ?? "").trim().slice(0, 40)}" is cut`);
          break;
        }
      }
    }
    return found;
  });
}

/**
 * A form screen (it has its own Close at the top) whose floating nav is still showing: the nav would sit
 * over Save, which these forms pin to the bottom. Returns the Close label when that happens.
 */
async function navOverForm(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const close = [...document.querySelectorAll<HTMLElement>("a[aria-label], button[aria-label]")].find(
      (el) => el.getAttribute("aria-label") === "Close" && el.getBoundingClientRect().top < 120 && el.getBoundingClientRect().width > 0,
    );
    const nav = document.querySelector("nav");
    const showing = nav && getComputedStyle(nav).position === "fixed" && nav.getBoundingClientRect().width > 0;
    return close && showing ? [location.pathname] : [];
  });
}

async function signIn(page: Page, baseURL: string) {
  await page.context().addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL })));
}

const screens = [
  "/budget",
  "/budget?tab=saving",
  "/budget/categories/new",
  "/budget/edit",
  "/review",
  "/expenses",
  "/expenses?view=analytics",
  "/expenses/all",
  "/expenses/new",
  "/expenses/voice",
  "/settings/import",
  "/expenses/trips/new",
  "/expenses/cash/new",
  "/expenses/recurring",
  "/expenses/recurring?tab=all",
  "/expenses/recurring/new",
  "/expenses/recurring/new?name=Council%20tax",
  "/expenses/trips",
  "/settings",
  "/budget/funds/new",
  "/budget?tab=debts",
  "/budget/debts/new",
  "/budget/debts/paid-off",
];

for (const path of screens) {
  test(`nothing spills out on ${path}`, async ({ page, baseURL }) => {
    await signIn(page, baseURL!);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname, "the screen itself, not a redirect").toBe(path.split("?")[0]);
    expect(await overflowing(page)).toEqual([]);
    expect(await wrappedButtons(page)).toEqual([]);
    expect(await navOverForm(page), "a form screen hides the floating nav").toEqual([]);
    // E2E_SHOTS=<folder>: also save light and dark screenshots, to compare with the design boards.
    if (process.env.E2E_SHOTS) {
      const name = path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
      await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png`, fullPage: true });
      await page.context().addCookies([{ name: "theme", value: "dark", url: baseURL! }]);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}-dark.png`, fullPage: true });
    }
  });
}

test("nothing spills out of a day ahead with a payment due", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses");
  await page.getByRole("button", { name: rx(en.calendar.due(ANY, ANY), "within") }).first().click();
  await expect(page.getByRole("button", { name: en.recurring.upcoming.addItNow })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/expenses-day-ahead.png`, fullPage: true });
});

test("typing a shop name suggests a category, and nothing spills out", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses/new");
  await page.getByPlaceholder(en.expenseForm.whatWasIt).filter({ visible: true }).fill("Tesco Metro");
  await expect(page.getByText(rx([en.expenseForm.suggestedHistory(ANY, ANY), en.expenseForm.suggestedWord(ANY)]))).toBeVisible();
  await expect(page.getByRole("group", { name: en.expenseForm.category }).getByRole("button", { name: /Grocery/, pressed: true })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/add-suggested.png`, fullPage: true });
});

for (const locale of ["en-GB", "zh-TW"] as const) {
  test(`the category pills on Add never wrap past two lines (${locale})`, async ({ page, baseURL }) => {
    await signIn(page, baseURL!);
    await admin.from("profiles").update({ language: locale }).eq("user_id", user!.id);
    await page.context().addCookies([{ name: "locale", value: locale, url: baseURL! }]);
    try {
      await page.goto("/expenses/new");
      // By name: the first group on a screen that is still loading is the whole form.
      const group = page.getByRole("group", { name: (locale === "zh-TW" ? zhTW : en).expenseForm.category }).filter({ visible: true });
      await expect(group.getByRole("button").first()).toBeVisible();
      const lines = await group.evaluate((el) => new Set([...el.querySelectorAll("button")].filter((b) => b.checkVisibility({ visibilityProperty: true })).map((b) => Math.round(b.getBoundingClientRect().top))).size);
      expect(lines).toBeLessThanOrEqual(2);
    } finally {
      await admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user!.id);
    }
  });
}

/**
 * The Saving tab. The seed's "Taiwan trip" is named like a place, so "Is Taiwan trip a trip?" (T1f) shows
 * above the funds; it's chosen on the server, so it's there in the first paint and the list never moves.
 */
async function openSavingTab(page: Page) {
  await page.goto("/budget?tab=saving");
  await expect(page.getByRole("region", { name: en.trips.fundIsTrip("Taiwan trip") })).toBeVisible();
}

test("T1f is in the first paint: the Saving list doesn't move under a finger", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/budget?tab=saving");
  const row = page.getByRole("link", { name: /^Emergency savings/ }).first();
  await expect(row).toBeVisible();
  const before = (await row.boundingBox())!.y;
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  expect((await row.boundingBox())!.y).toBe(before);
});

test("nothing spills out of a fund's screen or its edit form", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await openSavingTab(page);
  await page.getByRole("link", { name: /Taiwan trip/ }).first().click();
  await expect(page.getByText(en.saving.moneyInOut)).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/fund-screen.png`, fullPage: true });
  await page.getByRole("button", { name: en.saving.moreFor("Taiwan trip") }).click();
  await page.getByRole("menuitem", { name: en.saving.editShort }).click();
  await expect(page.getByRole("textbox", { name: en.saving.name })).toHaveValue("Taiwan trip");
  expect(await overflowing(page)).toEqual([]);
});

test("a fund's ⋯ menu keeps every item on one line (F2)", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await openSavingTab(page);
  await page.getByRole("button", { name: rx(en.saving.moreFor("Emergency savings"), "start") }).first().click();
  await expect(page.getByRole("menuitem", { name: en.saving.moveToAnother })).toBeVisible();
  expect(await wrappedButtons(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);
  for (const item of await page.getByRole("menuitem").all()) expect((await item.boundingBox())!.height).toBeLessThanOrEqual(44);
});

test("nothing spills out of Add money, with where the money comes from", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await openSavingTab(page);
  await page.getByRole("button", { name: rx(en.saving.moreFor("Taiwan trip"), "start") }).first().click();
  await page.getByRole("menuitem", { name: en.saving.addMoney }).click();
  const sheet = page.getByRole("dialog", { name: rx(en.saving.addMoneyTo(ANY)) });
  await expect(sheet.getByRole("radio", { name: rx(en.expenseForm.fromSpendingCard, "start") })).toHaveAttribute("aria-checked", "true");
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) {
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/add-money-sheet.png`, fullPage: true });
    await page.context().addCookies([{ name: "theme", value: "dark", url: baseURL! }]);
    await openSavingTab(page);
    await page.getByRole("button", { name: rx(en.saving.moreFor("Taiwan trip"), "start") }).first().click();
    await page.getByRole("menuitem", { name: en.saving.addMoney }).click();
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/add-money-sheet-dark.png`, fullPage: true });
  }
});

test("tapping a category pill moves none of the others, and Name is as tall as Date", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses/new");
  const pills = page.getByRole("group", { name: en.expenseForm.category }).getByRole("button");
  await expect(pills.first()).toBeVisible();
  const places = () => pills.evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [b.textContent, Math.round(r.x), Math.round(r.y), Math.round(r.width)]; }));
  const before = await places();
  // Every pill but More, which opens a sheet.
  for (let i = 0; i < before.length - 1; i++) {
    await pills.nth(i).click();
    await expect(pills.nth(i)).toHaveAttribute("aria-pressed", "true");
    expect(await places()).toEqual(before);
  }
  const height = async (field: Locator) => (await field.boundingBox())!.height;
  expect(await height(page.getByPlaceholder(en.expenseForm.whatWasIt).filter({ visible: true }))).toBe(await height(page.getByRole("button", { name: rx(en.expenseForm.date, "start") })));
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/add-pills.png`, fullPage: true });
});

test("card or cash under the amount: the switch stays put, two currencies make it a pill, and Note is as tall as Paid from", async ({ page, baseURL }) => {
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user!.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const takeOut = async (currency: string, local_amount: number, home_amount: number) => {
    const { error } = await client.from("cash_withdrawals").insert({ date: iso(-3), currency, local_amount, home_amount });
    if (error) throw error;
  };
  const shot = async (name: string) => {
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png`, fullPage: true });
  };
  const amount = page.getByRole("textbox", { name: en.expenseForm.amount });
  const place = async (l: Locator) => {
    const b = (await l.boundingBox())!;
    return [b.x, b.y, b.width, b.height].map(Math.round);
  };
  const clean = async () => {
    expect(await overflowing(page)).toEqual([]);
    expect(await wrappedButtons(page)).toEqual([]);
  };
  try {
    await takeOut("TWD", 500000, 11800);
    await signIn(page, baseURL!);
    await page.goto("/expenses/new");
    const paidWith = page.getByRole("radiogroup", { name: en.cash.paidWith });
    await amount.fill("250");
    await amount.blur();
    const before = await place(paidWith);
    const note = page.getByPlaceholder(en.expenseForm.notePlaceholder);
    expect((await note.boundingBox())!.height).toBe((await page.getByRole("button", { name: rx(en.expenseForm.paidFrom, "start") }).boundingBox())!.height);
    await clean();
    await shot("paid-with-card");
    await paidWith.getByRole("radio", { name: en.cash.cashChoice }).click();
    await expect(amount).toHaveValue("NT$250");
    expect(await place(paidWith)).toEqual(before);
    await clean();
    await shot("paid-with-cash");
    await takeOut("JPY", 2000000, 10250);
    await page.goto("/expenses/new");
    const pill = page.getByRole("button", { name: rx(en.cash.paidWith, "start") });
    await expect(pill).toBeVisible();
    await clean();
    await shot("paid-with-pill");
    await pill.click();
    await expect(page.getByRole("dialog", { name: en.cash.paidWith }).getByRole("radio")).toHaveCount(3);
    await page.waitForTimeout(400);
    await shot("paid-with-list");
    await page.goto("/expenses/recurring/new");
    await expect(page.getByRole("button", { name: rx(en.recurring.form.nextPayment, "start") })).toBeVisible();
    await clean();
    await shot("recurring-new");
    if (process.env.E2E_SHOTS) {
      await page.context().addCookies([{ name: "theme", value: "dark", url: baseURL! }]);
      await page.goto("/expenses/new");
      await expect(pill).toBeVisible();
      await shot("paid-with-pill-dark");
      await client.from("cash_withdrawals").delete().eq("currency", "JPY");
      await page.reload();
      await paidWith.getByRole("radio", { name: en.cash.cashChoice }).click();
      await amount.fill("250");
      await shot("paid-with-cash-dark");
    }
  } finally {
    await client.from("cash_withdrawals").delete().in("currency", ["TWD", "JPY"]);
  }
});

test("nothing spills out of the Add screen's Saving tab, with Where is it from? (C10s)", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses/new");
  await page.getByRole("radio", { name: en.expenseForm.entryTypes.saving }).click();
  // Where is it from? shows once there is an amount.
  await page.getByRole("tabpanel", { name: en.expenseForm.entryTypes.saving }).getByRole("textbox", { name: en.expenseForm.amount }).fill("50");
  const whereFrom = page.getByRole("radiogroup", { name: en.expenseForm.whereFrom });
  await expect(whereFrom.getByRole("radio", { name: rx(en.expenseForm.fromSpendingCard, "start") })).toHaveAttribute("aria-checked", "true");
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  expect(await navOverForm(page), "a form screen hides the floating nav").toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/add-saving-tab.png`, fullPage: true });
  await whereFrom.getByRole("radio", { name: rx(en.expenseForm.alreadyHad, "start") }).click();
  await expect(whereFrom.getByRole("radio", { name: rx(en.expenseForm.alreadyHad, "start") })).toHaveAttribute("aria-checked", "true");
  expect(await overflowing(page)).toEqual([]);
  if (process.env.E2E_SHOTS) {
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/add-saving-tab-source.png`, fullPage: true });
    await page.context().addCookies([{ name: "theme", value: "dark", url: baseURL! }]);
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.getByRole("radio", { name: en.expenseForm.entryTypes.saving }).click();
    await page.getByRole("tabpanel", { name: en.expenseForm.entryTypes.saving }).getByRole("textbox", { name: en.expenseForm.amount }).fill("50");
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/add-saving-tab-dark.png`, fullPage: true });
  }
});

test("nothing spills out of a debt's screen, or Log a payment with Which debt?", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/budget?tab=debts");
  await page.getByRole("link", { name: /Credit card with a long name/ }).first().click();
  await expect(page.getByRole("heading", { name: en.debts.payments })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/debt-screen.png`, fullPage: true });
  await page.getByRole("link", { name: en.debts.logPayment }).click();
  await expect(page.getByRole("group", { name: en.debts.whichDebt }).getByRole("button", { name: "Credit card with a long name" })).toHaveAttribute("aria-pressed", "true");
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/debt-payment.png`, fullPage: true });
});

test("nothing spills out of a trip's screen while away", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses/trips");
  await page.getByRole("link", { name: /Japan and the Kansai region/ }).first().click();
  await page.waitForURL(/\/expenses\/trips\/[0-9a-f-]{36}$/);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(en.trips.spendingLeft).filter({ visible: true }).first()).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/trip-screen.png`, fullPage: true });
});

test("nothing spills out of a trip's Expenses tab or its ⋯ options", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses/trips");
  await page.getByRole("link", { name: /Japan and the Kansai region/ }).first().click();
  await page.waitForURL(/\/expenses\/trips\/[0-9a-f-]{36}$/);
  // Once the screen is ready (a tap before hydration does nothing).
  await page.waitForLoadState("networkidle");
  await page.getByRole("radio", { name: en.trips.expenses }).click();
  await expect(page.getByRole("heading", { name: en.trips.whereItWent })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/trip-expenses.png`, fullPage: true });
  await page.getByRole("button", { name: en.trips.tripOptions }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/trip-options.png` });
});

test("nothing spills out of a finished trip without a budget", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses/trips");
  await page.getByRole("link", { name: /Paris/ }).first().click();
  await page.waitForURL(/\/expenses\/trips\/[0-9a-f-]{36}$/);
  await expect(page.getByText(en.trips.youSpent).filter({ visible: true }).first()).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/trip-past.png`, fullPage: true });
});

test("nothing spills out of New trip with a budget and a known cost", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  // With dates, so the spending money and a day show (H1-10).
  await page.goto("/expenses/trips/new?start=2027-04-04&end=2027-04-18");
  await page.getByRole("textbox", { name: en.trips.name }).fill("Portugal");
  await page.getByRole("switch", { name: en.trips.setBudget }).click();
  await page.getByRole("textbox", { name: en.trips.budgetLabel }).fill("2000");
  await page.getByRole("button", { name: en.trips.addCost }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox", { name: en.trips.name }).fill("Flights");
  await sheet.getByRole("textbox", { name: en.trips.costAmount }).fill("600");
  await sheet.getByRole("button", { name: en.trips.saveCost }).click();
  await expect(page.getByText(en.trips.spendingMoney).first()).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(await wrappedButtons(page)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/new-trip-budget.png`, fullPage: true });
});

test("nothing spills out of the daily amount sheet (D1i)", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/budget");
  await page.getByRole("button", { name: rx(en.budget.perDayHow(ANY)) }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
});

test("nothing spills out of the + menu or a tapped day", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses");
  await page.locator('[aria-current="date"]').filter({ visible: true }).click();
  expect(await overflowing(page)).toEqual([]);
  await page.getByRole("button", { name: en.shell.addExpense }).click();
  await expect(page.getByRole("link", { name: en.voice.byVoice })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
});

/** Every piece of text in the ring's centre lies inside the hole: none of it reaches the coloured ring. */
async function centreOutsideHole(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const fig of document.querySelectorAll("figure")) {
      const svg = fig.querySelector("svg");
      const centre = fig.querySelector('[data-donut-centre]');
      if (!svg || !centre || !(svg as SVGElement).getBoundingClientRect().width) continue;
      const box = svg.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      const hole = (box.width * 84) / 236; // the ring's inner edge (ds Donut: r96 24 thick, a focused slice r100 32 thick), in px
      for (const el of centre.querySelectorAll("*")) {
        if (el.children.length || !el.textContent?.trim()) continue;
        const r = el.getBoundingClientRect();
        const corners = [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]];
        if (corners.some(([x, y]) => Math.hypot(x - cx, y - cy) > hole)) bad.push(el.textContent.trim());
      }
    }
    return bad;
  });
}

test("the ring's centre text stays inside the hole, also with a category in focus", async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto("/expenses?view=analytics");
  await expect(page.locator('[data-donut-centre]').filter({ visible: true }).first()).toBeVisible();
  expect(await centreOutsideHole(page)).toEqual([]);
  await page.getByRole("list", { name: en.overview.categories }).getByRole("button").first().click();
  expect(await centreOutsideHole(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);
});

test("nothing spills out of Saving and Debts: long names and big amounts, English and Chinese (F1, F3, F4, F6, FA1, FA2, G1, G3, G5, Paid off)", async ({ page, baseURL }) => {
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user!.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const must = <T,>(r: { data: T; error: unknown }): NonNullable<T> => {
    if (r.error || r.data === null || r.data === undefined) throw r.error ?? new Error("no row");
    return r.data as NonNullable<T>;
  };
  // A fund with a long name holding £123,456.78 of a £1,234,567.89 target; a debt with a long name owing £1,234,567.89,
  // one paid off; and this budget's £12,345.67 savings waiting to be moved (F1's Move, F6).
  const longFund = "Emergency savings for the roof and the boiler";
  const fund = must(await client.from("funds").insert({ name: longFund, opening_pence: 12345678, target_pence: 123456789 }).select("id").single());
  const longDebt = "Barclaycard Platinum balance transfer card";
  const debt = must(await client.from("debts").insert({ name: longDebt, owed_pence: 123456789, monthly_pence: 1234567 }).select("id").single());
  const cleared = must(await client.from("debts").insert({ name: "Student loan from the university years", owed_pence: 100 }).select("id").single());
  const debtsCat = must(await client.from("categories").select("id").eq("name", "Debts").single());
  must(await client.from("transactions").insert({ name: "Paid it off", category_id: debtsCat.id, amount_pence: 100, date: iso(0), debt_id: cleared.id }).select("id"));
  const period = must(await admin.from("budget_periods").select("id, savings_pence").eq("user_id", user!.id).lte("start_date", iso(0)).gte("end_date", iso(0)).single());
  const prompt = await admin.from("savings_prompts").select("*").eq("period_id", period.id).maybeSingle();
  await admin.from("budget_periods").update({ savings_pence: 1234567 }).eq("id", period.id);
  await admin.from("savings_prompts").upsert({ user_id: user!.id, period_id: period.id, status: "waiting", split: [] });
  const fundScreen = `/budget/funds/${fund.id}`;
  const sheet = (button: (m: Messages) => string) => async (p: Page, m: Messages) => {
    await p.getByRole("button", { name: button(m), exact: true }).first().click();
    await p.getByRole("dialog").getByRole("textbox", { name: m.saving.amount }).fill("123456.78");
    return p.getByRole("dialog");
  };
  const screensToCheck: [string, string, (p: Page, m: Messages) => Promise<ReturnType<Page["getByRole"]>>][] = [
    ["saving", "/budget?tab=saving", async (p) => p.getByRole("link", { name: new RegExp(longFund) }).first()],
    ["fund", fundScreen, async (p) => p.getByRole("heading", { level: 1 })],
    ["add-money", fundScreen, sheet((m) => m.saving.addMoney)],
    ["withdraw", fundScreen, sheet((m) => m.saving.withdraw)],
    ["new-fund", "/budget/funds/new", async (p, m) => p.getByRole("textbox", { name: m.saving.name })],
    ["move", `/budget/move?period=${period.id}`, async (p, m) => p.getByRole("radio", { name: m.saving.byPercent })],
    ["debts", "/budget?tab=debts", async (p) => p.getByRole("link", { name: new RegExp(longDebt) }).first()],
    ["debt", `/budget/debts/${debt.id}`, async (p) => p.getByRole("heading", { level: 1 })],
    ["new-debt", "/budget/debts/new", async (p, m) => p.getByRole("textbox", { name: m.debts.name })],
    ["paid-off", "/budget/debts/paid-off", async (p) => p.getByRole("link", { name: /Student loan/ })],
  ];
  try {
    await signIn(page, baseURL!);
    for (const locale of ["en-GB", "zh-TW"]) {
      await admin.from("profiles").update({ language: locale }).eq("user_id", user!.id);
      await page.context().addCookies([{ name: "locale", value: locale, url: baseURL! }]);
      for (const [name, path, ready] of screensToCheck) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await page.waitForLoadState("networkidle");
        await expect(await ready(page, locale === "zh-TW" ? zhTW : en)).toBeVisible();
        expect(await overflowing(page), `${name}, ${locale}`).toEqual([]);
        expect(await wrappedButtons(page), `${name}, ${locale}`).toEqual([]);
        if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/saving-${name}-${locale}.png`, fullPage: true });
      }
    }
  } finally {
    await admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user!.id);
    await page.context().addCookies([{ name: "locale", value: "en-GB", url: baseURL! }]);
    if (prompt.data) await admin.from("savings_prompts").upsert(prompt.data);
    else await admin.from("savings_prompts").delete().eq("period_id", period.id);
    await admin.from("budget_periods").update({ savings_pence: period.savings_pence }).eq("id", period.id);
    await client.from("transactions").delete().eq("name", "Paid it off");
    await client.from("debts").delete().in("id", [debt.id, cleared.id]);
    await client.from("funds").delete().eq("id", fund.id);
  }
});

/**
 * Content a fixed footer covers even when scrolled to the end: the visible elements of the form whose
 * bottom sits below the footer's top. The footer is the fixed element holding the form's submit button.
 */
async function hiddenUnderFooter(page: Page): Promise<string[]> {
  // Scrolled to the end, and with the whole page in view (a full-page shot, or a tall phone).
  const hidden = await coveredByFooter(page, true);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: await page.evaluate(() => document.documentElement.scrollHeight) });
  await page.waitForTimeout(150);
  hidden.push(...(await coveredByFooter(page, false)).map((t) => `${t} (whole page in view)`));
  await page.setViewportSize(size);
  return hidden;
}

async function coveredByFooter(page: Page, scroll: boolean): Promise<string[]> {
  if (scroll) await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(150);
  return page.evaluate(() => {
    const submit = document.querySelector<HTMLElement>("form button[type=submit]");
    let footer = submit?.parentElement ?? null;
    while (footer && getComputedStyle(footer).position !== "fixed") footer = footer.parentElement;
    if (!footer) return ["no fixed footer"];
    const top = footer.getBoundingClientRect().top;
    const form = footer.closest("form")!;
    return [...form.querySelectorAll<HTMLElement>("p, h2, h3, li, button, input, [role=switch]")]
      .filter((el) => !footer!.contains(el) && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== "hidden")
      .filter((el) => el.getBoundingClientRect().bottom > top + 1)
      .map((el) => (el.textContent ?? el.tagName).trim().slice(0, 40));
  });
}

test("New trip's toast never hides the form: Spending money shows above the footer, English and Chinese (H1-13)", async ({ page, baseURL }) => {
  try {
    await signIn(page, baseURL!);
    for (const locale of ["en-GB", "zh-TW"]) {
      await admin.from("profiles").update({ language: locale }).eq("user_id", user!.id);
      await page.context().addCookies([{ name: "locale", value: locale, url: baseURL! }]);
      await page.goto("/expenses/trips/new?start=2027-04-04&end=2027-04-18");
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await page.getByRole("textbox").first().fill("Japan and the Kansai region, with a week in Hokkaido");
      await page.getByRole("switch").click();
      await page.getByRole("textbox").nth(1).fill("1234567");
      await page.getByRole("button", { name: (locale === "zh-TW" ? zhTW : en).trips.addCost }).click();
      let sheet = page.getByRole("dialog");
      await sheet.getByRole("textbox").first().fill("Flights");
      await sheet.getByRole("textbox").nth(1).fill("600");
      await sheet.getByRole("button").last().click();
      await expect(sheet).toBeHidden();
      await page.getByRole("button", { name: /Flights/ }).click();
      sheet = page.getByRole("dialog");
      await sheet.getByRole("textbox").first().fill("500");
      await sheet.getByRole("button").last().click();
      await expect(page.getByRole("status").filter({ visible: true }).first()).toBeVisible();
      await page.waitForTimeout(900);
      const hidden = await hiddenUnderFooter(page);
      if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/new-trip-toast-${locale}.png` });
      expect(hidden, `New trip with its toast, ${locale}`).toEqual([]);
    }
  } finally {
    await admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user!.id);
    await page.context().addCookies([{ name: "locale", value: "en-GB", url: baseURL! }]);
  }
});

test("nothing spills out of a trip's ending, its cash, a stop, Edit trip or Take out cash: long names and big amounts, English and Chinese (H4-2, H4-8, H3-18, H4-10, H3-14)", async ({ page, baseURL }) => {
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user!.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const must = <T,>(r: { data: T; error: unknown }): NonNullable<T> => {
    if (r.error || r.data === null || r.data === undefined) throw r.error ?? new Error("no row");
    return r.data as NonNullable<T>;
  };
  const ok = (r: { error: unknown }) => {
    if (r.error) throw r.error;
  };
  const { data: cats } = await client.from("categories").select("id,name");
  const eating = cats!.find((c) => c.name === "Eating out & Socialising")!.id;
  // An ended trip with a long name, a £1,234,567.89 budget, £123,456.78 left in its pot and NT$999,999.99 cash.
  const long = "Southeast Asia and the islands of the Andaman Sea";
  const fund = must(await client.from("funds").insert({ name: long, kind: "trip", target_pence: 123456789, target_date: iso(-40) }).select("id").single());
  const ended = must(
    await client.from("trips").insert({ name: long, flag: "🇹🇭", start_date: iso(-40), end_date: iso(-12), budget_pence: 123456789, fund_id: fund.id }).select("id").single(),
  );
  ok(await client.from("fund_movements").insert({ fund_id: fund.id, date: iso(-41), kind: "contribution", amount_pence: 12345678 }));
  ok(await client.from("trip_costs").insert({ trip_id: ended.id, name: "Flights to Bangkok and back via Singapore", planned_pence: 9876543, paid_pence: 9876543, booked: true }));
  ok(await client.from("transactions").insert({ name: "Street food in Chiang Mai's night bazaar", category_id: eating, amount_pence: 1234567, date: iso(-20) }));
  ok(await client.from("cash_withdrawals").insert({ date: iso(-30), currency: "TWD", local_amount: 99999999, home_amount: 2500000 }));
  // A stop with a long name on the trip running now (H3-18).
  const japan = must(await client.from("trips").select("id").eq("name", "Japan and the Kansai region").single());
  const stop = must(await client.from("trip_stops").insert({ trip_id: japan.id, place: "Kyoto and the temples of the Higashiyama district", flag: "🇯🇵", start_date: iso(-9), end_date: iso(33) }).select("id").single());
  const screensToCheck: [string, string, (p: Page, m: Messages) => ReturnType<Page["getByRole"]>][] = [
    ["ending", `/expenses/trips/${ended.id}`, (p, m) => p.getByText(m.tripEnd.whereRest)],
    ["cash", `/expenses/trips/${ended.id}/cash?currency=TWD`, (p, m) => p.getByText(m.tripEnd.whatHappened)],
    ["stop", `/expenses/trips/${japan.id}/stops/${stop.id}`, (p) => p.getByText(/Kyoto and the temples/)],
    ["edit", `/expenses/trips/${ended.id}/edit`, (p, m) => p.getByRole("textbox", { name: m.trips.name })],
    ["take-out-cash", `/expenses/cash/new?trip=${japan.id}`, (p, m) => p.getByText(m.cash.newTitle)],
  ];
  try {
    await signIn(page, baseURL!);
    for (const locale of ["en-GB", "zh-TW"]) {
      await admin.from("profiles").update({ language: locale }).eq("user_id", user!.id);
      await page.context().addCookies([{ name: "locale", value: locale, url: baseURL! }]);
      for (const [name, path, ready] of screensToCheck) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(ready(page, locale === "zh-TW" ? zhTW : en).filter({ visible: true }).first()).toBeVisible();
        await page.waitForLoadState("networkidle");
        expect(await overflowing(page), `${name}, ${locale}`).toEqual([]);
        expect(await wrappedButtons(page), `${name}, ${locale}`).toEqual([]);
        if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/trip-${name}-${locale}.png`, fullPage: true });
      }
      // The cash screen's Leftover cash sheet, read like H4-8 (audit 24 Dec), with its longest answer open.
      const m = locale === "zh-TW" ? zhTW : en;
      await page.goto("/expenses/cash");
      await page.getByRole("button", { name: m.cash.leftover }).first().click();
      const sheet = page.getByRole("dialog", { name: m.cash.leftoverTitle("TWD") });
      await sheet.getByRole("radio", { name: rx(m.cash.exchangedIt, "start") }).click();
      await expect(sheet.getByRole("button", { name: m.cash.confirm })).toBeVisible();
      expect(await overflowing(page), `leftover cash, ${locale}`).toEqual([]);
      expect(await wrappedButtons(page), `leftover cash, ${locale}`).toEqual([]);
      if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/leftover-cash-${locale}.png`, fullPage: true });
    }
  } finally {
    await admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user!.id);
    await page.context().addCookies([{ name: "locale", value: "en-GB", url: baseURL! }]);
    await client.from("trip_stops").delete().eq("id", stop.id);
    await client.from("trips").delete().eq("id", ended.id);
    await client.from("cash_withdrawals").delete().eq("currency", "TWD");
    await client.from("transactions").delete().eq("name", "Street food in Chiang Mai's night bazaar");
    await client.from("funds").delete().eq("id", fund.id);
  }
});

test("a long total (£123,456.78) still fits the ring's hole, in English and Chinese", async ({ page, baseURL }) => {
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user!.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const { data: cats } = await client.from("categories").select("id,name");
  const housing = cats!.find((c) => c.name === "Housing")!.id;
  const big = await client.from("transactions").insert({ name: "Deposit", category_id: housing, amount_pence: 12_345_678 - 8_700, date: iso(0) }).select("id").single();
  if (big.error) throw big.error;
  try {
    await signIn(page, baseURL!);
    for (const locale of ["en-GB", "zh-TW"]) {
      await admin.from("profiles").update({ language: locale }).eq("user_id", user!.id);
      await page.context().addCookies([{ name: "locale", value: locale, url: baseURL! }]);
      await page.goto("/expenses?view=analytics");
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator('[data-donut-centre]').filter({ visible: true }).first()).toBeVisible();
      expect(await centreOutsideHole(page), `total, ${locale}`).toEqual([]);
      if (process.env.E2E_SHOTS) await page.locator("figure").filter({ visible: true }).first().screenshot({ path: `${process.env.E2E_SHOTS}/ring-${locale}.png` });
      await page.getByRole("list", { name: (locale === "zh-TW" ? zhTW : en).overview.categories }).getByRole("button").first().click();
      expect(await centreOutsideHole(page), `focused, ${locale}`).toEqual([]);
    }
  } finally {
    await admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user!.id);
    await page.context().addCookies([{ name: "locale", value: "en-GB", url: baseURL! }]);
    await client.from("transactions").delete().eq("id", big.data.id);
  }
});

test("the bills chip sits under the spent total, never beside it: short £ and long NT$, English and Chinese (R38a, B1)", async ({ page, baseURL }) => {
  const client = createClient(stack!.url, stack!.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(user!.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  const { data: cats } = await client.from("categories").select("id,name");
  const housing = cats!.find((c) => c.name === "Housing")!.id;
  await signIn(page, baseURL!);
  const check = async (what: string) => {
    await page.goto("/expenses");
    const total = page.locator("[data-spent-total]").filter({ visible: true });
    const chip = total.locator("xpath=..").locator('a[href="/expenses/recurring"]').filter({ visible: true });
    await expect(chip).toBeVisible();
    const [t, c] = [(await total.boundingBox())!, (await chip.boundingBox())!];
    expect(c.y, `${what}: the chip starts below the total`).toBeGreaterThanOrEqual(t.y + t.height - 0.5);
    if (process.env.E2E_SHOTS) await total.locator("xpath=..").screenshot({ path: `${process.env.E2E_SHOTS}/bills-chip-${what}.png` });
  };
  let big: string | null = null;
  try {
    for (const [currency, long] of [["GBP", false], ["TWD", true]] as const) {
      if (long && !big) {
        const ins = await client.from("transactions").insert({ name: "Deposit", category_id: housing, amount_pence: 12_345_678, date: iso(0) }).select("id").single();
        if (ins.error) throw ins.error;
        big = ins.data.id;
      }
      for (const locale of ["en-GB", "zh-TW"]) {
        await admin.from("profiles").update({ language: locale, currency }).eq("user_id", user!.id);
        await page.context().addCookies([
          { name: "locale", value: locale, url: baseURL! },
          { name: "currency", value: currency, url: baseURL! },
        ]);
        await check(`${currency}-${locale}`);
      }
    }
  } finally {
    await admin.from("profiles").update({ language: "en-GB", currency: "GBP" }).eq("user_id", user!.id);
    await page.context().addCookies([
      { name: "locale", value: "en-GB", url: baseURL! },
      { name: "currency", value: "GBP", url: baseURL! },
    ]);
    if (big) await client.from("transactions").delete().eq("id", big);
  }
});

test("desktop screenshots, for comparing type sizes (only with E2E_SHOTS)", async ({ page, baseURL }) => {
  test.skip(!process.env.E2E_SHOTS, "set E2E_SHOTS=<folder> to save them");
  await signIn(page, baseURL!);
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const path of ["/budget", "/expenses?view=analytics", "/expenses/new"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await overflowing(page), path).toEqual([]);
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/desktop-${path.replace(/[^a-z0-9]+/gi, "-")}.png` });
  }
});

test("nothing spills out of Settings: long values, English and Chinese (I1, I2, I3, I3d, I4, I5, I6, I6s, I8, I9)", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  // A home time zone with a long city name, and paydays moved in a few months, so the rows hold long values.
  const before = await admin.from("profiles").select("timezone").eq("user_id", user!.id).single();
  await admin.from("profiles").update({ timezone: "America/Argentina/Buenos_Aires" }).eq("user_id", user!.id);
  const open = (name: (m: Messages) => string) => async (p: Page, m: Messages) => {
    await p.getByRole("button", { name: rx(name(m), "start") }).first().click();
    await p.waitForTimeout(500);
    return p.getByRole("dialog");
  };
  const checks: [string, string, (p: Page, m: Messages) => Promise<ReturnType<Page["getByRole"]>>][] = [
    ["I1", "/settings", async (p) => p.getByRole("heading", { level: 1 })],
    ["I8", "/settings", open((m) => m.prefs.appearance)],
    ["I9", "/settings", open((m) => m.prefs.homeZone)],
    ["I2", "/settings/language", async (p) => p.getByRole("heading", { level: 1 })],
    ["I3", "/settings/account", async (p) => p.getByRole("heading", { level: 1 })],
    [
      "I3d",
      "/settings/account",
      async (p, m) => {
        await p.getByRole("button", { name: m.prefs.downloadButton, exact: true }).click();
        return p.getByRole("status").filter({ hasText: /pocket-data\.zip/ });
      },
    ],
    ["I4", "/settings/privacy", async (p) => p.getByRole("heading", { level: 1 })],
    ["I5", "/settings/help", async (p) => p.getByRole("heading", { level: 1 })],
    ["I6", "/settings/dates", async (p) => p.getByRole("heading", { level: 1 })],
    ["I6s", "/settings/dates", open((m) => m.prefs.weekendOrHoliday)],
  ];
  try {
    await signIn(page, baseURL!);
    for (const locale of ["en-GB", "zh-TW"]) {
      await admin.from("profiles").update({ language: locale }).eq("user_id", user!.id);
      await page.context().addCookies([{ name: "locale", value: locale, url: baseURL! }]);
      for (const [name, path, ready] of checks) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await page.waitForLoadState("networkidle");
        await expect(await ready(page, locale === "zh-TW" ? zhTW : en)).toBeVisible();
        expect(await overflowing(page), `${name}, ${locale}`).toEqual([]);
        expect(await wrappedButtons(page), `${name}, ${locale}`).toEqual([]);
        expect(await cutLabels(page), `${name}, ${locale}`).toEqual([]);
        if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/settings-${name}-${locale}.png`, fullPage: true });
      }
    }
  } finally {
    await admin.from("profiles").update({ language: "en-GB", timezone: before.data?.timezone ?? "Europe/London" }).eq("user_id", user!.id);
    await page.context().addCookies([{ name: "locale", value: "en-GB", url: baseURL! }]);
  }
});

test("nothing spills out of sign-in and setup: a long category and big amounts, English and Chinese (A1, A1a, A1b, A2, A2p, A2a, A3, A3b, A5, A6, A7)", async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  const fresh = await seedSignedInUser(stack!, admin);
  const sheet = (name: string) => async (p: Page) => {
    await p.getByRole("button", { name: rx(name, "start") }).first().click();
    await p.waitForTimeout(500);
    return p.getByRole("dialog");
  };
  const step1 = async (p: Page, m: Messages) => {
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    const start = p.getByRole("button", { name: m.setup.start, exact: true });
    const income = p.getByRole("textbox", { name: m.setup.income });
    // Setup streams in after the shell: wait for A1b or step 1 (A7 opens on it).
    await start.or(income).waitFor();
    if (await start.isVisible()) await start.click();
    await income.fill("12,345,678.90");
  };
  const next = (p: Page, m: Messages) => p.getByRole("button", { name: m.common.continue, exact: true }).click();
  const signedIn: [string, string, (p: Page, m: Messages) => Promise<ReturnType<Page["getByRole"]>>][] = [
    ["A1b", "/onboarding", async (p, m) => {
      await p.evaluate(() => localStorage.clear());
      await p.reload();
      return p.getByRole("button", { name: m.setup.start, exact: true });
    }],
    ["A2", "/onboarding", async (p, m) => {
      await step1(p, m);
      return p.getByRole("heading", { level: 2 });
    }],
    ["A2p", "/onboarding", async (p, m) => {
      await step1(p, m);
      return sheet(`${m.setup.payday} `)(p);
    }],
    ["A2a", "/onboarding", async (p, m) => {
      await step1(p, m);
      return sheet(m.prefs.homeCurrency)(p);
    }],
    ["A3", "/onboarding", async (p, m) => {
      await step1(p, m);
      await next(p, m);
      await p.getByRole("button", { name: m.setup.addOwn, exact: true }).click();
      await p.getByRole("dialog").getByRole("textbox").fill("Weekend trips with the family to the seaside");
      await p.getByRole("dialog").getByRole("button", { name: m.setup.add, exact: true }).click();
      return p.getByRole("checkbox", { name: "Weekend trips with the family to the seaside" });
    }],
    ["A3b", "/onboarding", async (p, m) => {
      await step1(p, m);
      await next(p, m);
      await next(p, m);
      await p.getByRole("textbox", { name: m.setup.fundName, exact: true }).fill("Deposit for a flat near the river in Bermondsey");
      await p.getByRole("textbox", { name: m.setup.setAside }).fill("1,234,567.89");
      return p.getByRole("heading", { level: 2 });
    }],
    ["A7", "/onboarding?from=later", async (p, m) => {
      await step1(p, m);
      return p.getByRole("button", { name: m.common.close, exact: true });
    }],
    ["A5", "/expenses", async (p, m) => p.getByRole("link", { name: rx(m.setup.bannerAction, "start") }).first()],
    ["A6", "/budget", async (p, m) => p.getByRole("link", { name: m.setup.setUpBudget, exact: true })],
  ];
  try {
    for (const locale of ["en-GB", "zh-TW"]) {
      // Signed out: A1 and its language sheet (A1a).
      await page.context().clearCookies();
      await page.context().addCookies([{ name: "locale", value: locale, url: baseURL! }]);
      await page.goto("/login");
      await page.waitForLoadState("networkidle");
      expect(await overflowing(page), `A1, ${locale}`).toEqual([]);
      expect(await wrappedButtons(page), `A1, ${locale}`).toEqual([]);
      await expect(await sheet((locale === "zh-TW" ? zhTW : en).prefs.language)(page)).toBeVisible();
      expect(await overflowing(page), `A1a, ${locale}`).toEqual([]);
      if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/setup-A1a-${locale}.png`, fullPage: true });

      await page.context().addCookies(fresh.cookies.map((c) => ({ ...c, url: baseURL! })));
      await admin.from("profiles").update({ language: locale }).eq("user_id", fresh.id);
      for (const [name, path, ready] of signedIn) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await page.waitForLoadState("networkidle");
        await expect(await ready(page, locale === "zh-TW" ? zhTW : en)).toBeVisible();
        expect(await overflowing(page), `${name}, ${locale}`).toEqual([]);
        expect(await wrappedButtons(page), `${name}, ${locale}`).toEqual([]);
        expect(await cutLabels(page), `${name}, ${locale}`).toEqual([]);
        if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/setup-${name}-${locale}.png`, fullPage: true });
      }
    }
  } finally {
    await admin.auth.admin.deleteUser(fresh.id);
  }
});
