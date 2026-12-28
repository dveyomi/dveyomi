import type { Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Messages } from "../../src/i18n/messages";
import { ANY, anyNumber, rx, words, type Words } from "./say";

// One Shot per in-scope board on the 15 Dec canvas (docs/design/inventory.md), keyed by the NEW board ID.
// The account each board is shown as (and the test clock, if any) is in e2e/audit/scenarios.ts.
// A board the sample data or the app can't show yet carries `needs` and is recorded in gaps.json; only a
// board of a flow whose task hasn't run yet may (src/design/coverage.test.ts).
// `route: "new"` marks a board whose route does not exist in src/app yet (its flow task builds it).
// The "copy of <old ID>" in each inventory title says which shot of the earlier audit it replaces.

export type Shot = {
  flow: string;
  board: string;
  title: string;
  path?: string | ((ids: Record<string, string>) => string);
  steps?: (page: Page) => Promise<void>;
  /** Why the sample data or the app can't show this state: recorded as a gap. */
  needs?: string;
  /** "new": the route itself does not exist in src/app yet. */
  route?: "new";
  /**
   * Run after each variant's screenshot, even when its steps failed, to put back what `steps` wrote so the
   * next variant starts the same (E6y, E6n). It works on the data directly, never through the page.
   */
  after?: (ctx: { admin: SupabaseClient; userId: string }) => Promise<void>;
};

/** Waits for a sheet's slide-in to finish before the shot. */
const settle = (step: (page: Page) => Promise<void>) => async (page: Page) => {
  await step(page);
  await page.waitForTimeout(600);
};
/** Setup's answers wait in localStorage (R117): each setup shot starts from none. */
const freshSetup = async (page: Page) => {
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");
};
/** A2 as drawn: Start (A1b), then the boards' £4,286.23 coming in each payday. */
const setupStep1 = async (page: Page) => {
  await freshSetup(page);
  const { m } = await words(page);
  const start = page.getByRole("button", { name: rx(m.setup.start) });
  const income = page.getByRole("textbox", { name: rx(m.setup.income, "start") });
  // Setup streams in after the shell: wait for A1b or step 1 (A7 opens on it).
  await start.or(income).waitFor();
  if (await start.isVisible()) await start.click();
  await income.fill("4,286.23");
};
/** A trip's ⋯ (H4-6, H4-7). */
const tripMenu = async (page: Page) => page.getByRole("button", { name: rx((await words(page)).m.trips.tripOptions) }).first().click();
/** A button named by the variant's own words. */
const tap = (name: (w: Words) => RegExp) => async (page: Page) => {
  await page.getByRole("button", { name: name(await words(page)) }).first().click();
};
const typeName = (name: string) => async (page: Page) => {
  await page.getByRole("textbox").nth(1).fill(name);
  await page.waitForTimeout(400);
};
const click = (name: RegExp | string) => async (page: Page) => {
  await page.getByRole("button", { name }).first().click();
};
/**
 * A skeleton: taps the nav link to `path` and holds the page's data (every request for it but Next's
 * prefetch of the loading state), so the loading screen stays up past its 300 ms delay. openShot lets
 * the held request go before the next variant.
 */
const whileLoading = (path: string, link: (m: Messages) => string) => async (page: Page) => {
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      if (route.request().headers()["next-router-prefetch"]) await route.continue();
      // Otherwise never answered: the loading screen stays.
    },
  );
  await page.getByRole("link", { name: link((await words(page)).m), exact: true }).click();
  await page.waitForTimeout(1_000);
};
/** Add by voice (C12–C14, CT12–CT14, C17): types what was said and reads it (the local stand-in reader). */
const say = (text: string, then?: (page: Page) => Promise<void>) => async (page: Page) => {
  await page.getByRole("textbox").first().fill(text);
  await page.getByRole("button", { name: rx((await words(page)).m.voice.read) }).click();
  await page.waitForTimeout(1_500);
  if (then) await then(page);
};
/** C12, CT12: the words are sent, and the read is held, so "Sorting it out" stays up. */
const whileReading = (text: string) => async (page: Page) => {
  await page.route(
    (url) => url.pathname === "/expenses/voice",
    async (route) => {
      if (route.request().method() !== "POST") await route.continue();
      // The read is never answered: the reading screen stays.
    },
  );
  await page.getByRole("textbox").first().fill(text);
  await page.getByRole("button", { name: rx((await words(page)).m.voice.read) }).click();
  await page.waitForTimeout(1_000);
};
const C11_WORDS = "Yesterday. Tesco 34.20, Pret 6.95, Uber home 142, which was 14.20, cinema 24, popcorn 6.50, and boats 8.99";
const CT11_WORDS =
  "Yesterday at the night market. Sweet potato 35 Taiwanese dollars, hammer game 200, gun game 110, lottery 200, guava drink 600, which was 60, squares 100, and a key ring game 80. And on my card, a phone case 12.99 pounds, and Spotify 11.99";
/** Every Sunday in December, last year to next (B2 taps the first with spending). */
const decemberSundays = () => {
  const y = new Date().getUTCFullYear();
  const out: string[] = [];
  for (const year of [y - 1, y, y + 1]) for (let d = 1; d <= 31; d++) {
    const day = new Date(Date.UTC(year, 11, d));
    if (day.getUTCDay() === 0) out.push(day.toISOString().slice(0, 10));
  }
  return out;
};
/** B1s's date line: yesterday, as the toast's "dated Sat 12 Dec". */
const yesterday = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
/** C9: what Add another saved, removed again for the next variant. */
/** B1d: puts back the Uniqlo £39.99 its steps deleted (mid-budget's, 14 days ago), so the next variant deletes it again. */
const restoreUniqlo = async ({ admin, userId }: { admin: SupabaseClient; userId: string }) => {
  const left = await admin.from("transactions").select("id").eq("user_id", userId).eq("name", "Uniqlo").eq("amount_pence", 3999);
  if (left.error) throw new Error(`Reading B1d's Uniqlo: ${left.error.message}`);
  if (left.data.length > 0) return;
  const cat = await admin.from("categories").select("id").eq("user_id", userId).eq("name", "Shopping").single();
  if (cat.error) throw new Error(`Reading B1d's Shopping: ${cat.error.message}`);
  const day = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
  const { error } = await admin.from("transactions").insert({ user_id: userId, name: "Uniqlo", amount_pence: 3999, category_id: cat.data.id, date: day });
  if (error) throw new Error(`Putting back B1d's Uniqlo: ${error.message}`);
};
/** B7f: Analytics remembers Budget only in a cookie; this puts it back to Everything for the next shot. */
const scopeEverything = async (page: Page) => {
  await page.context().clearCookies({ name: "analytics-scope" });
};
const removePret = async ({ admin, userId }: { admin: SupabaseClient; userId: string }) => {
  const { error } = await admin.from("transactions").delete().eq("user_id", userId).eq("name", "Pret");
  if (error) throw new Error(`Removing C9's Pret: ${error.message}`);
};
/** D1m: puts back what D13o's Move took (as undo_move_money_to_category does), so the next variant moves it again. */
const undoMoves = async ({ admin, userId }: { admin: SupabaseClient; userId: string }) => {
  const moves = await admin.from("category_moves").select("id, period_id, category_id, parts").eq("user_id", userId).is("undone_at", null);
  if (moves.error) throw new Error(`Reading D1m's moves: ${moves.error.message}`);
  const shift = async (periodId: string, categoryId: string, by: number) => {
    const row = await admin.from("allocations").select("amount_pence").eq("period_id", periodId).eq("category_id", categoryId).single();
    if (row.error) throw new Error(`Reading an allocation: ${row.error.message}`);
    const set = await admin.from("allocations").update({ amount_pence: row.data.amount_pence + by }).eq("period_id", periodId).eq("category_id", categoryId);
    if (set.error) throw new Error(`Putting an allocation back: ${set.error.message}`);
  };
  for (const move of moves.data) {
    const parts = move.parts as { category_id?: string; amount_pence: number }[];
    let total = 0;
    for (const part of parts) {
      total += part.amount_pence;
      if (part.category_id) await shift(move.period_id, part.category_id, part.amount_pence);
    }
    await shift(move.period_id, move.category_id, -total);
    const del = await admin.from("category_moves").delete().eq("id", move.id);
    if (del.error) throw new Error(`Removing D1m's move: ${del.error.message}`);
  }
};
/** D1r: Grocery back in this budget at its £400 (as undo_remove_category_from_budget does). */
const putGroceryBack = async ({ admin, userId }: { admin: SupabaseClient; userId: string }) => {
  const today = new Date().toISOString().slice(0, 10);
  const grocery = await admin.from("categories").update({ removed_from: null }).eq("user_id", userId).eq("name", "Grocery").select("id").single();
  if (grocery.error) throw new Error(`Putting Grocery back: ${grocery.error.message}`);
  const period = await admin.from("budget_periods").select("id").eq("user_id", userId).lte("start_date", today).gte("end_date", today).single();
  if (period.error) throw new Error(`Reading the budget: ${period.error.message}`);
  const gone = await admin.from("allocations").delete().eq("period_id", period.data.id).eq("category_id", grocery.data.id);
  if (gone.error) throw new Error(`Clearing Grocery's allocation: ${gone.error.message}`);
  const a = await admin.from("allocations").insert({ user_id: userId, period_id: period.data.id, category_id: grocery.data.id, amount_pence: 40000 });
  if (a.error) throw new Error(`Putting Grocery's £400 back: ${a.error.message}`);
};
/** ST1c–ST1e: the starts-short roll plays on the first open only (R113); each variant is a first open. */
const unseeShort = async ({ admin, userId }: { admin: SupabaseClient; userId: string }) => {
  const { error } = await admin.from("budget_periods").update({ short_seen_at: null }).eq("user_id", userId);
  if (error) throw new Error(`Resetting the roll: ${error.message}`);
};
const scrollToEnd = async (page: Page) => {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
};
/** C16: a bank export chosen, its first four rows the board's and three already in Pocket (mid-budget's). */
const chooseBankFile = async (page: Page) => {
  const day = (offset: number) => {
    const d = new Date(Date.now() + offset * 86_400_000);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  };
  const rows: [number, string, string][] = [
    [-3, "Tesco Express", "-8.40"],
    [-3, "TfL travel", "-5.00"],
    [-2, "Pret A Manger", "-6.95"],
    [-2, "AMZN MKTP UK", "-23.99"],
    [-18, "WAITROSE 0412", "-36.50"],
    [-15, "DISHOOM KINGS X", "-42.00"],
    [-14, "UNIQLO OXFORD ST", "-39.99"],
  ];
  const csv = ["Date,Description,Amount", ...rows.map(([d, name, amount]) => `${day(d)},${name},${amount}`)].join("\r\n");
  await page.locator("input[type=file]").setInputFiles({ name: "monzo-december.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("heading", { name: rx((await words(page)).m.importer.previewTitle) }).waitFor();
};
const trip = (key: string, view?: string) => (i: Record<string, string>) => `/expenses/trips/${i[key]}${view ? `?view=${view}` : ""}`;

/** New trip (H1): the name, then a moment for its flag to follow. */
const tripName = (name: string) => async (page: Page) => {
  await page.getByRole("textbox").first().fill(name);
  await page.waitForTimeout(400);
};
const chooseFlag = async (page: Page) => page.getByRole("button", { name: rx((await words(page)).m.trips.chooseFlag, "within") }).click();
/** New trip with Japan's dates, a £2,000 budget and its flights at £600, estimated (H1-10 – H1-13). */
const withBudget = async (page: Page) => {
  await tripName("Japan")(page);
  await page.getByRole("switch").click();
  await page.getByRole("textbox").nth(1).fill("2000");
  await page.getByRole("button", { name: rx((await words(page)).m.trips.addCost) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox").first().fill("Flights");
  await sheet.getByRole("textbox").nth(1).fill("600");
  await sheet.getByRole("button").last().click();
  await page.waitForTimeout(400);
};

/** The suggestion card on Expenses (E6): Yes first, No second, in any language. */
const askCard = (page: Page) => page.getByRole("region", { name: /Netflix/ });
/**
 * Back to the seeded repeat-payer (e2e/audit/seed.ts) after E6y or E6n, whatever the page did: no recurring
 * payment, the three Netflix expenses plain again, no "don't ask" answer. Straight on the data, so it never
 * waits on the toast or its Undo.
 */
const resetAsk = async ({ admin, userId }: { admin: SupabaseClient; userId: string }) => {
  const steps = [
    () => admin.from("transactions").delete().eq("user_id", userId).neq("source", "manual"),
    () => admin.from("transactions").update({ recurring_rule_id: null }).eq("user_id", userId),
    () => admin.from("recurring_rules").delete().eq("user_id", userId),
    () => admin.from("recurring_dismissals").delete().eq("user_id", userId),
  ];
  for (const step of steps) {
    const { error } = await step();
    if (error) throw new Error(`Resetting repeat-payer: ${error.message}`);
  }
};

export const shots: Shot[] = [
  // A · Getting started
  { flow: "A", board: "A1", title: "Sign in", path: "/login" },
  { flow: "A", board: "A1a", title: "Language sheet (list picker): English, 繁體中文", path: "/login", steps: settle(click(/^(Language|語言)/)) },
  { flow: "A", board: "A1b", title: "Before setup: 3 steps, Start or Set up later", path: "/onboarding", steps: freshSetup },
  { flow: "A", board: "A2", title: "Set up: payday and income", path: "/onboarding", steps: setupStep1 },
  { flow: "A", board: "A2p", title: "Set up: Payday sheet, the 3 ways you’re paid (same as Budget dates, I6)", path: "/onboarding", steps: settle(async (p) => { await setupStep1(p); await click(/^(Payday|發薪日) /)(p); }) },
  { flow: "A", board: "A2a", title: "Home currency sheet (list picker): £ € $ NT$ ¥ ₦", path: "/onboarding", steps: settle(async (p) => { await setupStep1(p); await click(/^(Home currency|主要幣別)/)(p); }) },
  { flow: "A", board: "A3", title: "Set up: categories", path: "/onboarding", steps: async (p) => { await setupStep1(p); await click(/^(Continue|繼續)$/)(p); } },
  { flow: "A", board: "A3b", title: "Set up: savings fund", path: "/onboarding", steps: async (p) => { await setupStep1(p); await click(/^(Continue|繼續)$/)(p); await click(/^(Continue|繼續)$/)(p); } },
  { flow: "A", board: "A4", title: "First day of a new budget: empty Expenses", path: "/expenses" },
  { flow: "A", board: "A5", title: "Skipped setup: Expenses by month, “Set up your budget” banner", path: "/expenses" },
  { flow: "A", board: "A6", title: "EMPTY STATE · Skipped setup: Budget, “No budget yet”", path: "/budget" },
  { flow: "A", board: "A7", title: "Set up later: step 1 again, ✕ to close", path: "/onboarding?from=later", steps: setupStep1 },
  // B · Expenses
  { flow: "B", board: "B1", title: "Expenses home", path: "/expenses" },
  { flow: "B", board: "B2", title: "Tap a past day", path: "/expenses", steps: async (p) => { const { m, fmt } = await words(p); await p.getByRole("button", { name: rx(decemberSundays().flatMap((d) => [1, anyNumber].map((n) => m.calendar.spent(fmt.weekdayDate(d), ANY, n))), "start") }).first().click(); } },
  { flow: "B", board: "B3", title: "Tap a day ahead", path: "/expenses", steps: async (p) => { const { m } = await words(p); await p.getByRole("button", { name: rx(m.calendar.due(ANY, ANY), "start") }).nth(1).click(); } },
  { flow: "B", board: "B4", title: "Edge cases on the grid", path: "/expenses" },
  { flow: "B", board: "B5", title: "See all: every expense, grouped by day", path: "/expenses/all" },
  { flow: "B", board: "B6", title: "Tap the period", path: "/expenses", steps: click(/ – /) },
  { flow: "B", board: "B8", title: "Analytics: a slice focused", path: "/expenses?view=analytics", steps: click(/^Eating out/) },
  { flow: "B", board: "B9", title: "Analytics: tap the period", path: "/expenses?view=analytics", steps: click(/ – /) },
  { flow: "B", board: "B10", title: "Tap an expense: view and edit it", path: (i) => `/expenses/${i.txnHome}` },
  { flow: "B", board: "B11", title: "Analytics: nothing spent yet", path: "/expenses?view=analytics" },
  { flow: "B", board: "B12", title: "See all: no expenses yet", path: "/expenses/all?range=month" },
  { flow: "B", board: "B13", title: "A past day with nothing spent", path: "/expenses", steps: tap(({ m }) => rx(m.calendar.noExpenses(ANY))) },
  // The toast a voice save leaves (the save itself is C13's Save): Expenses opened as the save opens it.
  { flow: "C", board: "B1s", title: "Saved by voice at home: Expenses with the saved toast", path: () => `/expenses?saved=6&total=9484&on=${yesterday()}` },
  // C · Add
  { flow: "C", board: "C1", title: "+ menu", path: "/expenses", steps: tap(({ m }) => rx(m.shell.addExpense)) },
  { flow: "C", board: "C2", title: "Add manually: expense", path: "/expenses/new" },
  { flow: "C", board: "C3", title: "Tap the amount: number pad", path: "/expenses/new", steps: async (p) => p.getByRole("textbox").first().click() },
  { flow: "C", board: "C4", title: "A name used before", path: "/expenses/new", steps: typeName("Waitrose") },
  { flow: "C", board: "C5", title: "A known word", path: "/expenses/new", steps: typeName("Tesco Express") },
  { flow: "C", board: "C6", title: "No match: most-used first", path: "/expenses/new", steps: typeName("Zxq shop") },
  { flow: "C", board: "C7", title: "More categories", path: "/expenses/new", steps: click(/^More$|^更多/) },
  { flow: "C", board: "C8", title: "Repeat", path: "/expenses/new", steps: click(/^Repeat|^重複/) },
  {
    flow: "C",
    board: "C9",
    title: "After Add another",
    path: "/expenses/new",
    steps: async (p) => {
      await p.getByRole("textbox").first().fill("4.50");
      await typeName("Pret")(p);
      await p.getByRole("button", { name: rx((await words(p)).m.expenseForm.addAnother, "start") }).click();
      await p.waitForTimeout(1_000);
    },
    after: removePret,
  },
  { flow: "C", board: "C10", title: "Saving tab: into a fund", path: "/expenses/new", steps: async (p) => p.getByRole("radio", { name: rx((await words(p)).m.expenseForm.entryTypes.saving) }).click() },
  {
    flow: "H2",
    board: "C10b",
    title: "Set aside from a trip: the trip is picked",
    path: "/expenses/new",
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("radio", { name: rx(m.expenseForm.entryTypes.saving) }).click();
      await p.getByRole("group", { name: rx(m.expenseForm.towardsTrip) }).getByRole("button", { name: /Japan/ }).click();
    },
  },
  { flow: "C", board: "C11", title: "Add by voice: talk", path: "/expenses/voice" },
  { flow: "C", board: "C12", title: "Claude reads it", path: "/expenses/voice", steps: whileReading(C11_WORDS) },
  { flow: "C", board: "C13", title: "Check the entries", path: "/expenses/voice", steps: say(C11_WORDS) },
  { flow: "C", board: "C14", title: "Fix one row", path: "/expenses/voice", steps: say(C11_WORDS, click(/^Boots\?/)) },
  { flow: "C", board: "C16", title: "Import from a file", path: "/settings/import", steps: chooseBankFile },
  { flow: "C", board: "C17", title: "Voice: nothing understood", path: "/expenses/voice", steps: say("Um, so at the market we got some stuff and then the games after…") },
  // CT · Add on a trip (Taiwan is running in the sample data, so these open the trip versions)
  { flow: "CT", board: "CT1", title: "+ menu on a trip", path: "/expenses", steps: tap(({ m }) => rx(m.shell.addExpense)) },
  { flow: "CT", board: "CT2", title: "Add manually on a trip", path: "/expenses/new" },
  { flow: "CT", board: "CT2j", title: "Japan before the trip: add a cost paid from the Japan pot", path: (i) => `/expenses/new?trip=${i.tripJapan}` },
  { flow: "CT", board: "CT4", title: "A name used before, on a trip", path: "/expenses/new", steps: typeName("Waitrose") },
  { flow: "CT", board: "CT5", title: "A known word, on a trip", path: "/expenses/new", steps: typeName("Tesco Express") },
  { flow: "CT", board: "CT6", title: "No match, on a trip", path: "/expenses/new", steps: typeName("Zxq shop") },
  { flow: "CT", board: "CT11", title: "Add by voice on a trip", path: "/expenses/voice" },
  { flow: "CT", board: "CT12", title: "Claude reads it: NT$ is cash", path: "/expenses/voice", steps: whileReading(CT11_WORDS) },
  { flow: "CT", board: "CT13", title: "Check the entries on a trip", path: "/expenses/voice", steps: say(CT11_WORDS) },
  { flow: "CT", board: "CT14", title: "Fix one row on a trip", path: "/expenses/voice", steps: say(CT11_WORDS, click(/^Squid\?/)) },
  // D · Budget
  { flow: "D", board: "D1", title: "Budget mid-month", path: "/budget" },
  { flow: "D", board: "D1t", title: "Budget: bar tapped shows a tooltip", path: "/budget", steps: tap(({ m }) => rx(m.ds.showSpent)) },
  { flow: "D", board: "D1i", title: "Tap the daily amount: how it is worked out", path: "/budget", steps: tap(({ m }) => rx(m.budget.perDayHow(ANY))) },
  { flow: "D", board: "D2", title: "Tap ⋯ on a category", path: "/budget", steps: tap(({ m }) => rx(m.budget.moreFor(ANY))) },
  { flow: "D", board: "D3", title: "Tap a category: its own screen", path: (i) => `/budget/${i.catEating}` },
  { flow: "D", board: "D3e", title: "Category with all expenses shown", path: (i) => `/budget/${i.catEating}`, steps: tap(({ m }) => rx(m.category.seeAllExpenses(anyNumber))) },
  { flow: "D", board: "D4", title: "Add category", path: "/budget/categories/new" },
  { flow: "D", board: "D5", title: "Type a name: icon picked for you", path: "/budget/categories/new", steps: async (p) => { await p.getByLabel((await words(p)).m.category.name, { exact: true }).fill("Pets"); await p.waitForTimeout(400); } },
  { flow: "D", board: "D6", title: "Tap the icon to change it", path: "/budget/categories/new", steps: async (p) => { await p.getByLabel((await words(p)).m.category.name, { exact: true }).fill("Pets"); await p.waitForTimeout(400); await tap(({ m }) => rx([m.category.changeIcon, m.category.chooseIcon], "within"))(p); } },
  { flow: "D", board: "D7", title: "Edit a category", path: (i) => `/budget/${i.catGrocery}/edit` },
  { flow: "D", board: "D8", title: "Set new budget", path: "/budget/edit?from=review" },
  { flow: "D", board: "D9", title: "Budget review", path: "/review" },
  { flow: "D", board: "D9s", title: "Review with Split it picked", path: "/review", steps: async (p) => p.getByRole("radio", { name: rx((await words(p)).m.review.splitIt, "start") }).check() },
  { flow: "D", board: "D9d", title: "Split what is left", path: "/review/split" },
  { flow: "D", board: "D9c", title: "Review just done", path: "/review?done=1" },
  { flow: "D", board: "D9r", title: "Review, coming back later", path: "/review" },
  { flow: "D", board: "D10", title: "Over budget", path: "/budget" },
  { flow: "D", board: "D11", title: "Spending: no categories yet", path: "/budget" },
  { flow: "D", board: "D12", title: "A category with nothing spent", path: (i) => `/budget/${i.catEating}` },
  { flow: "D", board: "D13", title: "Cover the overspend", path: "/budget/cover" },
  { flow: "D", board: "D1b", title: "Payday: Action required", path: "/budget" },
  { flow: "D", board: "D1c", title: "New budget, day 1", path: "/budget" },
  // E · Recurring
  { flow: "E", board: "E1", title: "Recurring payments: Upcoming", path: "/expenses/recurring" },
  { flow: "E", board: "E2", title: "Recurring payments: All", path: "/expenses/recurring?tab=all" },
  { flow: "E", board: "E3", title: "Nothing set up: Coming up invites you", path: "/expenses" },
  { flow: "E", board: "E4", title: "Nothing set up: Budget invites you", path: "/budget" },
  { flow: "E", board: "E5", title: "First visit", path: "/expenses/recurring" },
  { flow: "E", board: "E6", title: "Two more ways in", path: "/expenses" },
  {
    flow: "E",
    board: "E6y",
    title: "Make it recurring tapped",
    path: "/expenses",
    steps: async (page) => {
      await askCard(page).getByRole("button").nth(0).click();
      await page.getByRole("status").filter({ hasText: "Netflix" }).waitFor();
    },
    after: resetAsk,
  },
  {
    flow: "E",
    board: "E6n",
    title: "Not recurring tapped",
    path: "/expenses",
    steps: async (page) => {
      await askCard(page).getByRole("button").nth(1).click();
      await page.getByRole("status").filter({ hasText: "Netflix" }).waitFor();
    },
    after: resetAsk,
  },
  { flow: "E", board: "E7", title: "Tap a payment: view and edit it", path: (i) => `/expenses/recurring/${i.ruleNetflix}` },
  {
    flow: "E",
    board: "E8",
    title: "Add a recurring payment",
    path: `/expenses/recurring/new?name=${encodeURIComponent("Council tax")}`,
    steps: async (page) => {
      const { m } = await words(page);
      await page.getByRole("textbox", { name: m.recurring.form.amount, exact: true }).fill("£150.00");
      // The board has the caret at the end of the name.
      await page.getByRole("textbox", { name: m.recurring.form.name, exact: true }).focus();
    },
  },
  // F · Saving
  { flow: "F", board: "F1", title: "Saving tab: your funds", path: "/budget?tab=saving" },
  { flow: "F", board: "F2", title: "Tap ⋯ on a fund", path: "/budget?tab=saving", steps: tap(({ m }) => rx(m.saving.moreFor("Emergency savings"))) },
  { flow: "F", board: "F3", title: "Tap a fund: its own screen", path: (i) => `/budget/funds/${i.fundEmergency}` },
  {
    flow: "F",
    board: "F4",
    title: "Add fund",
    path: "/budget/funds/new",
    steps: async (p) => {
      const { m, fmt } = await words(p);
      await p.getByRole("textbox", { name: m.saving.name, exact: true }).fill("Taiwan");
      await p.getByRole("button", { name: rx(`${m.saving.targetRow}${ANY}${m.saving.optional}`) }).click();
      await p.getByRole("dialog", { name: m.saving.targetRow, exact: true }).getByRole("textbox").fill("2000");
      await p.getByRole("button", { name: m.common.done, exact: true }).click();
      await p.getByRole("button", { name: rx(`${m.saving.byRow}${ANY}${m.saving.optional}`) }).click();
      const sheet = p.getByRole("dialog", { name: m.saving.byRow, exact: true });
      const june = fmt.monthYear("2027-06" as never);
      for (let i = 0; i < 24 && !(await sheet.getByText(june).isVisible()); i++) await sheet.getByRole("button", { name: m.ds.nextMonth, exact: true }).click();
      await sheet.getByRole("button", { name: rx(fmt.weekdayDate("2027-06-30"), "start") }).click();
      await sheet.getByRole("button", { name: m.common.done, exact: true }).click();
    },
  },
  {
    flow: "F",
    board: "F6",
    title: "Move money into funds",
    path: "/budget/move",
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("radio", { name: m.saving.byPercent, exact: true }).click();
      for (const [name, pct] of [["Emergency savings", "50%"], ["Investment", "20%"], [`Japan${ANY}`, "30%"]]) {
        await p.getByRole("radiogroup", { name: rx(m.saving.shareFor(name))  }).getByRole("radio", { name: pct }).click();
      }
    },
  },
  {
    flow: "F",
    board: "F6b",
    title: "Move money into funds: Amount selected",
    path: "/budget/move",
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("radio", { name: m.saving.byAmount, exact: true }).click();
      // The board's 50%, 20% and 30%, of this account's £300 (the boards draw £400).
      for (const [name, amount] of [["Emergency savings", "£150.00"], ["Investment", "£60.00"], [`Japan${ANY}`, "£90.00"]]) {
        await p.getByRole("textbox", { name: rx(m.saving.amountFor(name))  }).fill(amount);
      }
    },
  },
  { flow: "F", board: "F7", title: "No funds yet", path: "/budget?tab=saving" },
  {
    flow: "F",
    board: "FA1",
    title: "Fund: Add money asks where it’s from (live app’s add_to_fund, C10s pattern)",
    path: (i) => `/budget/funds/${i.fundEmergency}`,
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("button", { name: m.saving.addMoney, exact: true }).click();
      await p.getByRole("dialog").getByRole("textbox", { name: m.saving.amount, exact: true }).fill("£100.00");
    },
  },
  {
    flow: "F",
    board: "FA2",
    title: "Fund: Withdraw asks where it goes (live app’s withdraw_from_fund)",
    path: (i) => `/budget/funds/${i.fundEmergency}`,
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("button", { name: m.saving.withdraw, exact: true }).click();
      await p.getByRole("dialog").getByRole("textbox", { name: m.saving.amount, exact: true }).fill("£100.00");
    },
  },
  // G · Debts
  { flow: "G", board: "G1", title: "Debts tab: what you owe", path: "/budget?tab=debts" },
  { flow: "G", board: "G2", title: "Tap ⋯ on a debt", path: "/budget?tab=debts", steps: tap(({ m }) => rx(m.debts.moreFor("Credit card"))) },
  { flow: "G", board: "G3", title: "Tap a debt: its own screen", path: (i) => `/budget/debts/${i.debtCard}` },
  {
    flow: "G",
    board: "G4",
    title: "Log a payment",
    path: (i) => `/expenses/new?category=${i.categoryDebts}&debt=${i.debtCard}`,
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("textbox", { name: m.expenseForm.amount, exact: true }).fill("£100.00");
      await p.getByRole("textbox", { name: m.expenseForm.name, exact: true }).fill("Credit card payment");
    },
  },
  {
    flow: "G",
    board: "G5",
    title: "Add debt",
    path: "/budget/debts/new",
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("textbox", { name: m.debts.name, exact: true }).fill("Credit card");
      for (const [row, amount] of [[m.debts.leftNow, "980"], [m.debts.monthlyRow, "100"]]) {
        await p.getByRole("button", { name: rx(row, "start") }).click();
        await p.getByRole("dialog", { name: row, exact: true }).getByRole("textbox").fill(amount);
        await p.getByRole("button", { name: m.common.done, exact: true }).click();
      }
    },
  },
  { flow: "G", board: "G6", title: "No debts yet", path: "/budget?tab=debts" },
  // H1 · Trips: find and create
  { flow: "H1", board: "H1-1", title: "Trips: none yet", path: "/expenses/trips" },
  { flow: "H1", board: "H1-2", title: "Trips list: now, coming up, past", path: "/expenses/trips" },
  { flow: "H1", board: "H1-3", title: "New trip: empty", path: "/expenses/trips/new" },
  { flow: "H1", board: "H1-4", title: "Flag: tap to change", path: "/expenses/trips/new", steps: async (p) => { await tripName("Japan")(p); await chooseFlag(p); } },
  { flow: "H1", board: "H1-5", title: "Flag: searching", path: "/expenses/trips/new", steps: async (p) => { await tripName("Portugal")(p); await chooseFlag(p); await p.getByRole("searchbox").fill("por"); } },
  { flow: "H1", board: "H1-6", title: "Flag: no match in the name", path: "/expenses/trips/new", steps: tripName("Summer holiday") },
  { flow: "H1", board: "H1-7", title: "Flag: several countries", path: "/expenses/trips/new", steps: tripName("Europe") },
  { flow: "H1", board: "H1-8", title: "Choose dates", path: "/expenses/trips/new", steps: async (p) => { await tripName("Japan")(p); await tap(({ m }) => rx(m.trips.dates, "start"))(p); } },
  { flow: "H1", board: "H1-9", title: "Just track it (no budget)", path: "/expenses/trips/new?start=2027-04-04&end=2027-04-18", steps: tripName("Japan") },
  {
    flow: "H1",
    board: "H1-10",
    title: "With a budget: total, then known costs",
    path: "/expenses/trips/new?start=2027-04-04&end=2027-04-18",
    steps: async (p) => {
      await withBudget(p);
      // The full-page shot draws the fixed footer where the window ends: scrolled to the end, that's the page's end.
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(200);
    },
  },
  { flow: "H1", board: "H1-11", title: "Add a cost", path: "/expenses/trips/new?start=2027-04-04&end=2027-04-18", steps: async (p) => { await withBudget(p); await tap(({ m }) => rx(m.trips.addCost))(p); await p.getByRole("dialog").getByRole("textbox", { name: rx((await words(p)).m.trips.name) }).fill("Stay"); await p.getByRole("dialog").getByRole("textbox", { name: rx((await words(p)).m.trips.costAmount) }).fill("450"); } },
  { flow: "H1", board: "H1-12", title: "Booked: the real price", path: "/expenses/trips/new?start=2027-04-04&end=2027-04-18", steps: async (p) => { await withBudget(p); await click(/Flights/)(p); await p.getByRole("dialog").getByRole("textbox").first().fill("500"); } },
  { flow: "H1", board: "H1-13", title: "Booked for less", path: "/expenses/trips/new?start=2027-04-04&end=2027-04-18", steps: async (p) => { await withBudget(p); await click(/Flights/)(p); await p.getByRole("dialog").getByRole("textbox").first().fill("500"); await p.getByRole("dialog").getByRole("button").last().click(); await p.getByRole("status").filter({ visible: true }).first().waitFor();
      // The full-page shot draws the fixed footer where the window ends: scrolled to the end, that's the page's end.
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      // The capture replays the toast's spring-in (a faded toast over Create trip): once it has finished,
      // the toast is pinned where it settled. Its end state is no transform, so nothing else changes.
      // (Only the spring-in: the time-left line runs for the toast's whole life.)
      const springs = '[role=status][class*="animate-toast-in"], [role=status] [class*="animate-toast-in"]';
      await p.waitForFunction((sel) => [...document.querySelectorAll(sel)].every((el) => el.getAnimations().every((a) => a.playState === "finished")), springs);
      await p.evaluate((sel) => document.querySelectorAll<HTMLElement>(sel).forEach((el) => (el.style.animation = "none")), springs);
      await p.waitForTimeout(200);
    } },
  // H2 · Before the trip
  { flow: "H2", board: "H2-1", title: "Coming up, no budget", path: trip("tripLisbon") },
  { flow: "H2", board: "H2-2", title: "Coming up, saving on track", path: trip("tripJapan") },
  { flow: "H2", board: "H2-3", title: "Coming up, saving behind", path: trip("tripJapan") },
  { flow: "H2", board: "H2-4", title: "Expenses tab: nothing yet", path: trip("tripJapan", "expenses") },
  // H3 · During the trip
  { flow: "H3", board: "H3-1", title: "Banner on Expenses", path: "/expenses" },
  { flow: "H3", board: "H3-2", title: "Banner on Budget", path: "/budget" },
  { flow: "H3", board: "H3-3", title: "+ menu during a trip", path: "/expenses", steps: tap(({ m }) => rx(m.shell.addExpense)) },
  { flow: "H3", board: "H3-4", title: "First expense abroad: make a trip?", path: "/expenses" },
  { flow: "H3", board: "H3-5", title: "Taiwan with its pot: spending money left", path: trip("tripTaiwan") },
  { flow: "H3", board: "H3-5n", title: "A trip with no budget, just tracking", path: trip("tripTaiwan") },
  { flow: "H3", board: "H3-6", title: "With a budget: spending money left", path: trip("tripTaiwan") },
  { flow: "H3", board: "H3-7", title: "Add a cost while away", path: trip("tripTaiwan"), steps: async (p) => { await click(/Add a cost|新增費用/)(p); await p.getByRole("dialog").getByRole("textbox").first().fill("Kyoto ryokan"); await p.getByRole("dialog").getByRole("textbox").nth(1).fill("180"); } },
  {
    flow: "H3",
    board: "H3-8",
    title: "Plans changed: new daily figure",
    path: trip("tripTaiwan"),
    steps: async (p) => {
      await click(/Add a cost|新增費用/)(p);
      await p.getByRole("dialog").getByRole("textbox").first().fill("Kyoto ryokan");
      await p.getByRole("dialog").getByRole("textbox").nth(1).fill("180");
      await p.getByRole("dialog").getByRole("button").last().click();
      await p.waitForTimeout(1_500);
    },
    after: async ({ admin, userId }) => {
      await admin.from("trip_costs").delete().eq("user_id", userId).eq("name", "Kyoto ryokan");
    },
  },
  { flow: "H3", board: "H3-9", title: "Running low", path: trip("tripTaiwan") },
  { flow: "H3", board: "H3-10", title: "Trip money used up", path: trip("tripTaiwan") },
  { flow: "H3", board: "H3-11", title: "Expenses tab: where it went", path: trip("tripTaiwan", "expenses") },
  { flow: "H3", board: "H3-11b", title: "Japan: Expenses tab", path: trip("tripJapan", "expenses") },
  { flow: "CT", board: "H3-11s", title: "Saved by voice on a trip: Expenses tab with the saved toast", path: (i) => `${trip("tripTaiwan", "expenses")(i)}&saved=9&total=4421&toTrip=8&toBudget=1` },
  { flow: "H3", board: "H3-12", title: "Add an expense while away", path: "/expenses/new" },
  { flow: "H3", board: "H3-13", title: "Edit an expense on a trip", path: (i) => `/expenses/${i.txnTrip}` },
  { flow: "H3", board: "H3-14", title: "Take out cash", path: "/expenses/cash/new" },
  {
    flow: "H3",
    board: "H3-15",
    title: "New trip: add stops as you go",
    path: "/expenses/trips/new?start=2027-03-01&end=2027-03-28",
    steps: async (p) => {
      const { m, fmt } = await words(p);
      await p.getByRole("textbox", { name: rx(m.trips.name) }).fill("Thailand");
      await tap(() => rx(m.trips.addStopsLine, "within"))(p);
      for (const [place, from, to] of [["Bangkok", "2027-03-01", "2027-03-06"], ["Chiang Mai", "2027-03-07", "2027-03-28"]]) {
        await tap(() => rx(`${ANY}${m.trips.addStop}`))(p);
        const sheet = p.getByRole("dialog").last();
        await sheet.getByRole("textbox").first().fill(place);
        await sheet.getByRole("button", { name: rx([m.trips.stopDates, m.trips.choose], "within") }).first().click();
        const range = p.getByRole("dialog").last();
        await range.getByRole("button", { name: fmt.weekdayDate(from), exact: true }).click();
        await range.getByRole("button", { name: fmt.weekdayDate(to), exact: true }).click();
        await range.getByRole("button", { name: m.common.done, exact: true }).click();
        await p.getByRole("dialog").last().getByRole("button", { name: m.trips.saveStop, exact: true }).click();
        await p.getByText(place).filter({ visible: true }).first().waitFor();
      }
    },
  },
  { flow: "H3", board: "H3-16", title: "One trip, with stops inside it", path: trip("tripThailand") },
  { flow: "H3", board: "H3-17", title: "Add a stop", path: trip("tripThailand"), steps: async (p) => { await click(/^Add a stop$|^新增停留地點$/)(p); await p.getByRole("dialog").getByRole("textbox").first().fill("Pai"); } },
  { flow: "H3", board: "H3-18", title: "Tap a stop: that place's spending", path: (i) => `/expenses/trips/${i.tripThailand}/stops/${i.stopChiangMai}` },
  { flow: "H3", board: "H3-19", title: "During a trip, nothing spent yet", path: trip("tripTaiwan") },
  // H4 · After the trip
  { flow: "H4", board: "H4-1", title: "Ended, no budget", path: trip("tripParis") },
  { flow: "H4", board: "H4-2", title: "Trip ended with money left", path: trip("tripTaiwan") },
  {
    flow: "H4",
    board: "H4-3",
    title: "Moved: confirmation",
    path: trip("tripTaiwan"),
    steps: async (p) => {
      await tap(({ m }) => rx(m.tripEnd.move(ANY)))(p);
      await p.waitForTimeout(1_500);
    },
    // Puts the money back as undo_trip_leftover would, so the next variant asks again.
    after: async ({ admin, userId }) => {
      const left = (await admin.from("trip_leftovers").select("trip_id, withdrawal_id, contribution_id").eq("user_id", userId).maybeSingle()).data;
      if (!left) return;
      const ids = [left.withdrawal_id, left.contribution_id].filter(Boolean);
      await admin.from("trip_leftovers").delete().eq("trip_id", left.trip_id);
      if (ids.length) await admin.from("fund_movements").delete().in("id", ids);
      await admin.from("trips").update({ leftover_handled_at: null }).eq("id", left.trip_id);
    },
  },
  { flow: "H4", board: "H4-3c", title: "Cash kept", path: (i) => `/expenses/trips/${i.tripTaiwan}?cash=TWD` },
  { flow: "H4", board: "H4-4", title: "Ended over budget", path: trip("tripTaiwan") },
  { flow: "H4", board: "H4-5", title: "A past trip", path: trip("tripParis") },
  { flow: "H4", board: "H4-5b", title: "Taiwan, coming back later", path: trip("tripTaiwan") },
  { flow: "H4", board: "H4-6", title: "Trip ⋯ menu", path: trip("tripParis"), steps: tripMenu },
  { flow: "H4", board: "H4-6b", title: "Japan: trip ⋯ menu", path: trip("tripJapan"), steps: tripMenu },
  { flow: "H4", board: "H4-7", title: "Delete trip?", path: trip("tripParis"), steps: async (p) => { await tripMenu(p); await p.getByRole("dialog").getByRole("button", { name: rx((await words(p)).m.trips.deleteTrip) }).click(); } },
  { flow: "H4", board: "H4-8", title: "Leftover cash", path: (i) => `/expenses/trips/${i.tripTaiwan}/cash` },
  { flow: "H4", board: "H4-9", title: "No past trips yet", path: "/expenses/trips" },
  { flow: "H4", board: "H4-10", title: "Edit trip: Taiwan", path: (i) => `/expenses/trips/${i.tripTaiwan}/edit` },
  { flow: "H4", board: "H4-10b", title: "Edit trip: Japan", path: (i) => `/expenses/trips/${i.tripJapan}/edit` },
  // H5 · The spending chart
  { flow: "H5", board: "H5-1", title: "Long trip: bars per week", path: trip("tripSEA") },
  { flow: "H5", board: "H5-2", title: "Tap a week", path: trip("tripSEA"), steps: async (p) => { await p.locator("button:has([data-highlight])").filter({ visible: true }).first().click(); await p.waitForTimeout(400); } },
  { flow: "H5", board: "H5-3", title: "During a long trip", path: trip("tripSEA") },
  { flow: "H5", board: "H5-4", title: "Very long trip: bars per month", path: trip("tripGap") },
  { flow: "H5", board: "H5-5", title: "Short trip", path: trip("tripAmsterdam") },
  { flow: "H5", board: "H5-6", title: "One huge day, empty days, a refund", path: trip("tripBali") },
  // I · Settings
  { flow: "I", board: "I1", title: "Settings", path: "/settings" },
  { flow: "I", board: "I2", title: "Language and currency", path: "/settings/language" },
  { flow: "I", board: "I3", title: "Account: export and delete", path: "/settings/account" },
  { flow: "I", board: "I3d", title: "Data downloaded: toast, no Undo (from I3)", path: "/settings/account", steps: async (p) => { await click(/^(Download|下載)$/)(p); await p.getByRole("status").filter({ hasText: /pocket-data\.zip/ }).waitFor(); await p.waitForTimeout(700); } },
  { flow: "I", board: "I4", title: "Privacy", path: "/settings/privacy" },
  { flow: "I", board: "I5", title: "Help and feedback", path: "/settings/help" },
  { flow: "I", board: "I6", title: "Settings: budget dates", path: "/settings/dates" },
  { flow: "I", board: "I6s", title: "If payday isn’t a working day: day before / after / don’t move", path: "/settings/dates", steps: settle(click(/^(Weekend or bank holiday|週末或國定假日)/)) },
  { flow: "I", board: "I8", title: "Appearance", path: "/settings", steps: settle(click(/^(Appearance|外觀)/)) },
  { flow: "I", board: "I9", title: "Home time zone picker (from I1)", path: "/settings", steps: settle(click(/^(Home time zone|所在時區)/)) },
  // Skeletons while a screen loads (filed under DS on the canvas; each belongs to its screen's flow)
  // The 21 Dec snapshot's new boards. B1q and B10q (R38a), MX7 (the nav) and Task 10b's FX4, FX4s, B1d,
  // B7e, B7g, B7f, C2n and C10s are built; the rest wait for the task the catch-up plan gives them
  // (scenarios.ts laterBoards, or their flow's task).
  { flow: "B", board: "B1q", title: "Payment added automatically: quiet “Automatic” label", path: "/expenses" },
  { flow: "B", board: "B10q", title: "Its expense screen: “Added automatically on its due day”", path: (i) => `/expenses/${i.txnAuto}` },
  { flow: "B", board: "MX7", title: "Selected tab motion (the bottom nav)", path: "/expenses" },
  { flow: "B", board: "FX4", title: "Expenses: “Spent” is all outgoings, with ⓘ", path: "/expenses" },
  { flow: "B", board: "FX4s", title: "Expenses: the Spent ⓘ breakdown sheet", path: "/expenses", steps: click(/^Spent: where it came from$|^已花：錢從哪裡來$/) },
  {
    flow: "B",
    board: "B1d",
    title: "Expense deleted: back on Expenses, toast with Undo (from B10)",
    path: "/expenses/all",
    steps: async (p) => {
      // Open Uniqlo's screen as from Expenses, so Delete lands back there (B1d). A cold dev server compiles
      // the screen first: longer than an action's 4 s.
      const href = await p.getByRole("link", { name: /^Uniqlo/ }).first().getAttribute("href");
      const url = new URL(href ?? "", p.url());
      url.searchParams.set("returnTo", "/expenses");
      await p.goto(url.toString(), { timeout: 30_000 });
      await p.waitForLoadState("networkidle");
      await p.getByRole("button", { name: rx((await words(p)).m.expenseForm.delete) }).click();
      await p.waitForURL(/\/expenses(\?|$)/, { timeout: 15_000 });
      await p.waitForTimeout(800);
    },
    after: restoreUniqlo,
  },
  { flow: "B", board: "B7e", title: "Analytics: Everything, compared with last budget", path: "/expenses?view=analytics", steps: scopeEverything },
  {
    flow: "B",
    board: "B7g",
    title: "Analytics: Count spending from (sheet)",
    path: "/expenses?view=analytics",
    steps: async (p) => {
      await scopeEverything(p);
      await p.getByRole("button", { name: rx((await words(p)).m.overview.scope.everything) }).click();
    },
  },
  {
    flow: "B",
    board: "B7f",
    title: "Analytics: Budget only, compared with last budget",
    path: "/expenses?view=analytics",
    steps: async (p) => {
      const { m } = await words(p);
      await p.getByRole("button", { name: rx(m.overview.scope.everything) }).click();
      await p.getByRole("radio", { name: rx(m.overview.scope.budget, "start") }).click();
      await p.waitForTimeout(400);
      await scopeEverything(p);
    },
  },
  {
    flow: "C",
    board: "C2n",
    title: "Netflix added by hand counts as the recurring payment, not added twice",
    path: "/expenses/new",
    steps: async (p) => {
      await p.getByRole("textbox").first().fill("10.99");
      await typeName("Netflix")(p);
    },
  },
  {
    flow: "C",
    board: "C10s",
    title: "Saving mid-budget asks where it’s from (PR #28 wording)",
    path: "/expenses/new",
    steps: async (p) => {
      await p.getByRole("radio", { name: rx((await words(p)).m.expenseForm.entryTypes.saving) }).click();
      await p.getByRole("button", { name: /^Emergency savings$/ }).click();
      await p.getByRole("textbox").first().fill("50");
      await p.waitForTimeout(300);
    },
  },
  { flow: "D", board: "D1o", title: "One category over, budget not: amber “1 category over” pill, red row, no action asked", path: "/budget" },
  { flow: "D", board: "D2o", title: "Category ⋯ menu: Edit, Move money (→ D13o), Remove from budget", path: "/budget", steps: tap(({ m }) => rx(m.budget.moreFor(`Eating out${ANY}`))) },
  { flow: "D", board: "D13o", title: "Move money into one category (from D2o): Move £12.40 → D1", path: (i) => `/budget/cover?category=${i.catEating}` },
  {
    flow: "D",
    board: "D1m",
    title: "£12.40 moved to Eating out: toast with Undo (from D13o)",
    path: (i) => `/budget/cover?category=${i.catEating}`,
    steps: async (p) => {
      const { m, fmt } = await words(p);
      await p.getByRole("button", { name: rx(m.budget.moveAmount(fmt.money(1240))) }).click();
      await p.waitForURL(/\/budget$/);
      await p.waitForTimeout(800);
    },
    after: undoMoves,
  },
  {
    flow: "D",
    board: "D1r",
    title: "Grocery removed from this budget: toast with Undo (from D2)",
    path: "/budget",
    steps: async (p) => {
      const { m } = await words(p);
      await tap(() => rx(m.budget.moreFor(`Grocery${ANY}`)))(p);
      await p.getByRole("menuitem", { name: rx(m.category.removeFromBudget) }).click();
      await p.getByRole("status").filter({ visible: true }).first().waitFor();
      await p.waitForTimeout(600);
    },
    after: putGroceryBack,
  },
  { flow: "D", board: "D10n", title: "Over budget, nothing to cover it with: no Move money, comes off the next budget", path: "/budget" },
  { flow: "D", board: "D13p", title: "Cover the overspend: only part can be covered (Still over £70.60)", path: "/budget/cover" },
  { flow: "D", board: "D8b", title: "Next budget scrolled: slim bar above Start", path: "/budget/edit?from=review", steps: scrollToEnd },
  { flow: "D", board: "D8s", title: "Next budget after moving money to savings: “To savings − £50.00” (PR #28)", path: "/budget/edit?from=review" },
  { flow: "D", board: "D8m", title: "Next budget on a moved payday: why, plus “Change”", path: "/budget/edit?from=review" },
  { flow: "D", board: "D8d", title: "When does this budget start? (from the dates or “Change”)", needs: "Task 8c: waiting on David, how a budget starts today or on another day (R123; decisions-for-david.md, Task 8c)" },
  { flow: "D", board: "D8e", title: "Next budget, no categories yet", path: "/budget/edit" },
  { flow: "D", board: "D8z", title: "Next budget, nothing entered", path: "/budget/edit" },
  { flow: "D", board: "ST1d", title: "First open: changed digits roll down, then pill and “−£84.20” (Replay)", path: "/budget", steps: async (p) => p.waitForTimeout(2_500), after: unseeShort },
  { flow: "D", board: "ST1c", title: "Starts short: amber pill + “−£84.20”, one ⓘ on “a day”, normal status from day 3", path: "/budget", steps: async (p) => p.waitForTimeout(2_500), after: unseeShort },
  {
    flow: "D",
    board: "ST1e",
    title: "One sheet: your plan − over last budget = Left to spend, then the a-day sum",
    path: "/budget",
    steps: async (p) => {
      await p.waitForTimeout(2_500);
      const { m, fmt } = await words(p);
      await p.getByRole("button", { name: rx(m.budget.startsShort(fmt.money(8420))) }).click();
      await p.waitForTimeout(600);
    },
    after: unseeShort,
  },
  { flow: "D", board: "D1w", title: "Savings waiting to be moved: a dot on the Saving tab (opens F1)", path: "/budget" },
  { flow: "H2", board: "FX3", title: "A booked trip cost and its expense are linked: “✓ Paid · in Expenses”, counted once", path: trip("tripJapan") },
  { flow: "B", board: "SL1", title: "Skeleton: Expenses loading", path: "/budget", steps: whileLoading("/expenses", (m) => m.shell.tabs.expenses) },
  { flow: "D", board: "SL2", title: "Skeleton: Budget loading", path: "/expenses", steps: whileLoading("/budget", (m) => m.shell.tabs.budget) },
  {
    flow: "H3",
    board: "SL3",
    title: "Skeleton: a trip loading",
    path: "/expenses/trips",
    // Taps Taiwan and holds the trip's data (every request for it but the prefetch), so its loading screen stays up.
    steps: async (p) => {
      await p.route(
        (url) => /^\/expenses\/trips\/[0-9a-f-]{36}$/.test(url.pathname),
        async (route) => {
          if (route.request().headers()["next-router-prefetch"]) await route.continue();
        },
      );
      await p.getByRole("link", { name: /Taiwan/ }).first().click();
      await p.waitForTimeout(1_000);
    },
  },
  // Shared sheets
  { flow: "PK", board: "PK1", title: "Date picker sheet", path: "/expenses/new", steps: async (p) => { await p.getByRole("button", { name: rx((await words(p)).m.expenseForm.date, "start") }).first().click(); } },
  { flow: "PK", board: "PK2", title: "List picker sheet", path: "/expenses/new", steps: async (p) => { await p.getByRole("button", { name: rx((await words(p)).m.expenseForm.paidFrom, "start") }).first().click(); } },
];

/** Screens with no board of their own: captured for the audit, never compared. */
export const noBoard: Shot[] = [
  { flow: "no-board", board: "", title: "Budget: Spending (later pass)", path: "/budget" },
  { flow: "no-board", board: "", title: "Edit budget", path: "/budget/edit" },
  { flow: "no-board", board: "", title: "Period review", path: "/review" },
  { flow: "no-board", board: "", title: "Cash", path: "/expenses/cash" },
  { flow: "no-board", board: "", title: "All expenses", path: "/expenses/all" },
  { flow: "no-board", board: "", title: "Add by voice", path: "/expenses/voice" },
  { flow: "no-board", board: "", title: "Help and feedback", path: "/settings/feedback" },
];
