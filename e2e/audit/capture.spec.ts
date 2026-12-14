import { mkdirSync, writeFileSync } from "node:fs";
import { test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING, type SeededUser } from "../session";
import { seedExistingUser, seedNewUser } from "./seed";

// The design audit's capture: every board in the 12 marked rows, plus the screens with no board,
// screenshotted at 390px from the look-alike data, in light, dark and Chinese.
// Runs only with E2E_AUDIT=<folder>: npx playwright test e2e/audit/capture.spec.ts --trace off
// A board whose state the sample data can't reach is written to <folder>/gaps.json, not skipped silently.

const out = process.env.E2E_AUDIT;
const stack = localStack();
let admin: SupabaseClient;
let existing: SeededUser;
let fresh: SeededUser;
let ids: Record<string, string> = {};

type Shot = {
  flow: string;
  board: string;
  title: string;
  who?: "existing" | "new" | "signedOut";
  path?: string | ((ids: Record<string, string>) => string);
  steps?: (page: Page) => Promise<void>;
  /** Why the sample data can't show this state: recorded as a gap. */
  needs?: string;
};

const more = (page: Page) => page.getByRole("button", { name: /options|more|⋯/i }).first();
const typeName = (name: string) => async (page: Page) => {
  await page.getByRole("textbox").nth(1).fill(name);
  await page.waitForTimeout(400);
};

const shots: Shot[] = [
  // 1. Smart categories
  { flow: "smart-categories", board: "SmartCat", title: "12. A name used before", path: "/expenses/new", steps: typeName("Waitrose") },
  { flow: "smart-categories", board: "SmartCatKeyword", title: "12b. A known word", path: "/expenses/new", steps: typeName("Tesco Express") },
  { flow: "smart-categories", board: "SmartCatNone", title: "12c. No match", path: "/expenses/new", steps: typeName("Zxq shop") },
  // 2. Saving tab
  { flow: "saving", board: "Funds", title: "13. Saving tab", path: "/budget?tab=saving" },
  { flow: "saving", board: "FundsMenu", title: "13b. ⋯ on a fund", path: "/budget?tab=saving", steps: async (p) => more(p).click() },
  { flow: "saving", board: "FundDetail", title: "13c. A fund's screen", path: (i) => `/budget/funds/${i.fundEmergency}` },
  { flow: "saving", board: "NewFund", title: "13e. Add fund", path: "/budget/funds/new" },
  // 3. Debts tab
  { flow: "debts", board: "Debts", title: "14. Debts tab", path: "/budget?tab=debts" },
  { flow: "debts", board: "DebtsMenu", title: "14b. ⋯ on a debt", path: "/budget?tab=debts", steps: async (p) => more(p).click() },
  { flow: "debts", board: "DebtDetail", title: "14c. A debt's screen", path: (i) => `/budget/debts/${i.debtCard}` },
  { flow: "debts", board: "DebtPayment", title: "14d. Log a payment", path: (i) => `/expenses/new?debt=${i.debtCard}` },
  { flow: "debts", board: "NewDebt", title: "14e. Add debt", path: "/budget/debts/new" },
  { flow: "debts", board: "DebtsEmpty", title: "14f. No debts yet", needs: "a set-up budget with no debts" },
  // 4. Trips 1: find Trips and create a trip
  { flow: "trips-1", board: "J01", title: "1a. Trips in the top bar", path: "/expenses" },
  { flow: "trips-1", board: "J02", title: "1b. Trips: none yet", needs: "a set-up budget with no trips" },
  { flow: "trips-1", board: "J03", title: "1c. Now, coming up, past", path: "/expenses/trips" },
  { flow: "trips-1", board: "J04", title: "1e. New trip: empty", path: "/expenses/trips/new" },
  { flow: "trips-1", board: "J05", title: "1f. Choose dates", path: "/expenses/trips/new", steps: async (p) => p.getByLabel(/start/i).first().click() },
  { flow: "trips-1", board: "J06", title: "1g. Just track it", path: "/expenses/trips/new", steps: typeName("Japan") },
  { flow: "trips-1", board: "E1", title: "1h. With a budget", path: "/expenses/trips/new", steps: async (p) => p.getByText(/set a budget/i).first().click() },
  { flow: "trips-1", board: "E2", title: "1i. Add a cost", path: "/expenses/trips/new", steps: async (p) => { await p.getByText(/set a budget/i).first().click(); await p.getByText(/add cost/i).first().click(); } },
  { flow: "trips-1", board: "E3", title: "1j. Booked: the real price", needs: "a new trip with a booked cost being edited" },
  { flow: "trips-1", board: "E3b", title: "1k. Booked for less", needs: "a new trip with a cost booked below its estimate" },
  { flow: "trips-1", board: "Flag1", title: "1e·1 Flag: tap to change", path: "/expenses/trips/new", steps: async (p) => { await typeName("Japan")(p); await p.getByRole("button", { name: /flag/i }).first().click(); } },
  { flow: "trips-1", board: "Flag2", title: "1e·2 Flag: searching", path: "/expenses/trips/new", steps: async (p) => { await p.getByRole("button", { name: /flag/i }).first().click(); await p.getByRole("searchbox").fill("tai"); } },
  { flow: "trips-1", board: "Flag3", title: "1e·3 Flag: no match", path: "/expenses/trips/new", steps: typeName("Summer holiday") },
  { flow: "trips-1", board: "Flag4", title: "1e·4 Flag: several countries", path: "/expenses/trips/new", steps: typeName("Europe") },
  // 5. Trips 2: before the trip
  { flow: "trips-2", board: "J08", title: "2a. Coming up, no budget", needs: "a coming trip without a budget" },
  { flow: "trips-2", board: "E4", title: "2b. Coming up, saving on track", path: (i) => `/expenses/trips/${i.tripJapan}` },
  { flow: "trips-2", board: "J10", title: "2c. Coming up, saving behind", needs: "a coming trip whose fund is behind its plan" },
  { flow: "trips-2", board: "J13", title: "2d. Expenses tab: nothing yet", path: (i) => `/expenses/trips/${i.tripJapan}?view=expenses` },
  { flow: "trips-2", board: "TripConvert", title: "2e. Turn a fund into the trip", path: (i) => `/budget/funds/${i.fundEmergency}/trip` },
  // 6. Trips 3: during the trip
  { flow: "trips-3", board: "J11", title: "3a. No budget: just tracking", path: (i) => `/expenses/trips/${i.tripTaiwan}` },
  { flow: "trips-3", board: "E5", title: "3b. With a budget", needs: "a running trip with a budget" },
  { flow: "trips-3", board: "E6", title: "3c. Add a cost while away", needs: "a running trip with a budget" },
  { flow: "trips-3", board: "E7", title: "3d. Plans changed", needs: "a running trip with a budget" },
  { flow: "trips-3", board: "J12b", title: "3e. Running low", needs: "a running trip nearly out of money" },
  { flow: "trips-3", board: "J12c", title: "3f. Trip money used up", needs: "a running trip over its budget" },
  { flow: "trips-3", board: "TripExpenses", title: "3g. Expenses tab", path: (i) => `/expenses/trips/${i.tripTaiwan}?view=expenses` },
  { flow: "trips-3", board: "J15", title: "3h. Add an expense while away", path: "/expenses/new" },
  { flow: "trips-3", board: "TripExpenseEdit", title: "3i. Edit an expense on a trip", path: (i) => `/expenses/${i.txnTrip}` },
  { flow: "trips-3", board: "TripCashOut", title: "3j. Take out cash", path: "/expenses/cash/new" },
  // 7. Trips 4: after the trip
  { flow: "trips-4", board: "J16", title: "4a. Ended, no budget", path: (i) => `/expenses/trips/${i.tripParis}` },
  { flow: "trips-4", board: "TripAfter", title: "4b. Ended with money left", needs: "a finished trip with its own money left" },
  { flow: "trips-4", board: "J19", title: "4c. Moved: confirmation", needs: "a finished trip with its own money left" },
  { flow: "trips-4", board: "J17b", title: "4d. Ended over budget", needs: "a finished trip over its budget" },
  { flow: "trips-4", board: "J18", title: "4e. A past trip", path: (i) => `/expenses/trips/${i.tripParis}` },
  { flow: "trips-4", board: "J20", title: "4f. Trip ⋯ menu", path: (i) => `/expenses/trips/${i.tripParis}`, steps: async (p) => more(p).click() },
  { flow: "trips-4", board: "J21", title: "4g. Delete trip?", path: (i) => `/expenses/trips/${i.tripParis}`, steps: async (p) => { await more(p).click(); await p.getByRole("button", { name: /delete/i }).first().click(); } },
  // 8. Trips 5: the spending chart
  { flow: "trips-5", board: "ChartWeeks", title: "5a. Long trip: bars per week", needs: "a 13-week trip" },
  { flow: "trips-5", board: "ChartWeek", title: "5b. Tap a week", needs: "a 13-week trip" },
  { flow: "trips-5", board: "ChartWeeksDuring", title: "5c. During a long trip", needs: "a running 13-week trip" },
  { flow: "trips-5", board: "ChartMonths", title: "5d. Very long trip: bars per month", needs: "a 6-month trip" },
  { flow: "trips-5", board: "ChartShort", title: "5e. Short trip (2 days)", needs: "a 2-day trip" },
  { flow: "trips-5", board: "ChartOutlier", title: "5f. A huge day, empty days, a refund", needs: "a trip with one huge day and a refund" },
  // 9. More than one place (option A)
  { flow: "stops", board: "FA1", title: "A1. One trip, stops inside", needs: "a trip with stops" },
  { flow: "stops", board: "FA2", title: "A2. Add a stop", needs: "a trip with stops" },
  { flow: "stops", board: "FA3", title: "A3. Tap a stop", needs: "a trip with stops" },
  { flow: "stops", board: "FA4", title: "A4. New trip: add stops", path: "/expenses/trips/new" },
  // 10. Calendar tab
  { flow: "calendar", board: "CalD1", title: "1. Days ahead show what's due", path: "/expenses" },
  { flow: "calendar", board: "CalD3", title: "2. Tap a past day", path: "/expenses", steps: async (p) => p.getByRole("gridcell").filter({ hasText: /£/ }).first().click() },
  { flow: "calendar", board: "CalD2", title: "3. Tap a day ahead", path: "/expenses", steps: async (p) => p.getByRole("gridcell").last().click() },
  { flow: "calendar", board: "CalE1", title: "4. Edge cases on the grid", needs: "a refund day, an unchecked payment and a £1k+ day" },
  { flow: "calendar", board: "CalE2", title: "5. Empty: first day of a budget", needs: "a budget starting today" },
  // 11. Recurring payments (option 1)
  { flow: "recurring", board: "Rec1a", title: "1a. Coming up links to the list", path: "/expenses" },
  { flow: "recurring", board: "Rec1b", title: "1b. Budget: left to pay", path: "/budget" },
  { flow: "recurring", board: "RecList", title: "1c. Upcoming", path: "/expenses/recurring" },
  { flow: "recurring", board: "RecAll", title: "1d. All", path: "/expenses/recurring?tab=all" },
  { flow: "recurring", board: "Rec1e", title: "1e. Nothing set up: Coming up", needs: "a set-up budget with no recurring payments" },
  { flow: "recurring", board: "Rec1f", title: "1f. Nothing set up: Budget", needs: "a set-up budget with no recurring payments" },
  { flow: "recurring", board: "RecEmpty", title: "1g. First visit", needs: "a set-up budget with no recurring payments" },
  { flow: "recurring", board: "Rec1g", title: "1h. Repeat on the Add form", path: "/expenses/new", steps: async (p) => p.getByText(/repeat/i).first().click() },
  // 12. Where trips sit (option 1)
  { flow: "trips-place", board: "T1a", title: "1a. No trip: the Trips button", needs: "a set-up budget with no trip running" },
  { flow: "trips-place", board: "T1b", title: "1b. Banner on Expenses", path: "/expenses" },
  { flow: "trips-place", board: "T1c", title: "1c. Banner on Budget", path: "/budget" },
  { flow: "trips-place", board: "T1d", title: "1d. + menu during a trip", path: "/expenses", steps: async (p) => p.getByRole("button", { name: /add/i }).last().click() },
  { flow: "trips-place", board: "T1e", title: "1e. First expense abroad", needs: "a foreign cash expense outside any trip" },
  { flow: "trips-place", board: "T1f", title: "1f. A fund named like a place", path: "/budget?tab=saving" },
  { flow: "trips-place", board: "T1g", title: "1g. The Trips list", path: "/expenses/trips" },
  // Screens with no board: shown next to a "Needs redesign" placeholder.
  { flow: "no-board", board: "", title: "Sign in", who: "signedOut", path: "/login" },
  { flow: "no-board", board: "", title: "Onboarding", who: "new", path: "/onboarding" },
  { flow: "no-board", board: "", title: "Budget: Spending (later pass)", path: "/budget" },
  { flow: "no-board", board: "", title: "Edit budget", path: "/budget/edit" },
  { flow: "no-board", board: "", title: "Period review", path: "/review" },
  { flow: "no-board", board: "", title: "Cash", path: "/expenses/cash" },
  { flow: "no-board", board: "", title: "All expenses", path: "/expenses/all" },
  { flow: "no-board", board: "", title: "Add by voice", path: "/expenses/voice" },
  { flow: "no-board", board: "", title: "Settings", path: "/settings" },
  { flow: "no-board", board: "", title: "Import", path: "/settings/import" },
  { flow: "no-board", board: "", title: "Help and feedback", path: "/settings/feedback" },
  { flow: "no-board", board: "", title: "Privacy", path: "/privacy" },
];


test.beforeAll(async () => {
  test.skip(!out, "Set E2E_AUDIT=<folder> to capture the audit");
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  existing = await seedExistingUser(stack!, admin);
  fresh = await seedNewUser(stack!, admin);
  const one = async (table: string, name: string) =>
    ((await admin.from(table).select("id").eq("user_id", existing.id).eq("name", name).limit(1).single()).data as { id: string }).id;
  ids = {
    fundEmergency: await one("funds", "Emergency savings"),
    debtCard: await one("debts", "Credit card"),
    tripTaiwan: await one("trips", "Taiwan"),
    tripJapan: await one("trips", "Japan"),
    tripParis: await one("trips", "Paris"),
    txnTrip: await one("transactions", "7-Eleven"),
  };
  mkdirSync(out!, { recursive: true });
  writeFileSync(`${out}/gaps.json`, JSON.stringify(shots.filter((s) => s.needs).map(({ flow, board, title, needs }) => ({ flow, board, title, needs })), null, 2));
});

test.afterAll(async () => {
  for (const u of [existing, fresh]) if (u) await admin.auth.admin.deleteUser(u.id);
});

const variants = [
  { suffix: "", theme: "light", locale: "en-GB" },
  { suffix: "-dark", theme: "dark", locale: "en-GB" },
  { suffix: "-zh", theme: "light", locale: "zh-TW" },
] as const;

shots
  .filter((s) => !s.needs)
  .forEach((s, n) => {
    test(`${s.flow} · ${s.board || s.title}`, async ({ page, baseURL }) => {
      test.setTimeout(150_000);
      page.setDefaultTimeout(4_000);
      const who = s.who ?? "existing";
      const user = who === "existing" ? existing : who === "new" ? fresh : null;
      const dir = `${out}/${s.flow}`;
      mkdirSync(dir, { recursive: true });
      const name = `${String(n).padStart(2, "0")}-${s.board || s.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
      const errors: string[] = [];
      for (const v of variants) {
        await page.context().clearCookies();
        if (user) {
          await admin.from("profiles").update({ language: v.locale }).eq("user_id", user.id);
          await page.context().addCookies(user.cookies.map((c) => ({ ...c, url: baseURL! })));
        }
        await page.context().addCookies([
          { name: "theme", value: v.theme, url: baseURL! },
          { name: "locale", value: v.locale, url: baseURL! },
        ]);
        const path = typeof s.path === "function" ? s.path(ids) : s.path!;
        await page.goto(path, { timeout: 30_000 });
        await page.waitForLoadState("networkidle");
        if (s.steps) {
          try {
            await s.steps(page);
            await page.waitForTimeout(500);
          } catch (e) {
            errors.push(`${v.suffix || "light"}: steps failed (${(e as Error).message.split("\n")[0]})`);
          }
        }
        await page.screenshot({ path: `${dir}/${name}${v.suffix}.png`, fullPage: true });
      }
      if (errors.length) writeFileSync(`${dir}/${name}.steps.txt`, errors.join("\n"));
      if (user) await admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user.id);
    });
  });
