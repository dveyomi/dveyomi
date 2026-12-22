import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dropAudit, openShot, seedAudit, type Audit } from "./audit/harness";
import { adminClient, localStack, STACK_MISSING } from "./session";

// Structure checks for the 15 Dec boards, one describe per flow. Each flow task of the redesign plan
// (Tasks 7-14) fills its own with a test per board; the side-by-side images are `npm run boards:compare`.
// A flow not done yet holds a single skipped placeholder, so the suite stays green and the list shows
// which flows are still to do. The checks run as the audit's mid-budget account (e2e/audit/seed.ts).

const todo = [
  "A · Getting started",
  "B · Expenses",
  "C and CT · Add an expense (at home and on a trip)",
  "F · Saving",
  "G · Debts",
  "H · Trips",
  "I · Settings",
];

for (const flow of todo) {
  test.describe(flow, () => {
    test.skip("boards: filled by the flow's task", () => {});
  });
}

const stack = localStack();
let audit: Audit | undefined;

async function open(page: Page, baseURL: string, path: string | ((ids: Record<string, string>) => string)) {
  const err = await openShot(page, baseURL, audit!, { flow: "D", board: "", title: "check", path }, { suffix: "", theme: "light", locale: "en-GB" });
  expect(err).toBeNull();
}

test.describe("D · Budget and review", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    test.skip(stack === null, STACK_MISSING);
    const admin: SupabaseClient = adminClient(stack!);
    audit = await seedAudit(stack!, admin, ["mid-budget"]);
  });

  test.afterAll(async () => {
    if (audit) await dropAudit(audit);
  });

  test("D1: title, tabs, the card's daily line and bills row, the categories", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await expect(page.getByRole("heading", { level: 1, name: "Budget" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Spending" })).toBeChecked();
    await expect(page.getByText("Left to spend", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^How £[\d,.]+ a day is worked out$/ })).toHaveText(/^£[\d,.]+ a day · \d+ days? left/);
    await expect(page.getByRole("link", { name: /in bills by .* payments?/ })).toHaveAttribute("href", "/expenses/recurring");
    await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Add category" })).toHaveAttribute("href", "/budget/categories/new");
  });

  test("D1t: tapping the bar shows what was spent", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: "Show amount spent" }).click();
    await expect(page.getByText(/^£[\d,.]+ of £[\d,.]+ spent from your budget$/)).toBeVisible();
  });

  test("D1i: the daily line opens how it is worked out, with five rows and Done", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: /a day is worked out$/ }).click();
    const sheet = page.getByRole("dialog", { name: /^£[\d,.]+ a day$/ });
    await expect(sheet.getByRole("listitem")).toHaveCount(5);
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toBeHidden();
  });

  test("D2: a category in use's ⋯ offers Edit, Move money and Remove from budget, never Delete (R138)", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: "More for Grocery" }).click();
    await expect(page.getByRole("menuitem", { name: "Edit" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Move money" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Remove from budget" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Delete category" })).toHaveCount(0);
  });

  test("D3 and D3e: a category's own screen shows five expenses, then all of them in place", async ({ page, baseURL }) => {
    await open(page, baseURL!, (i) => `/budget/${i.catEating}`);
    await expect(page.getByRole("heading", { level: 1, name: "Eating out & Socialising" })).toBeVisible();
    const list = page.getByRole("region", { name: "Expenses" }).getByRole("listitem");
    await expect(list).toHaveCount(5);
    const seeAll = page.getByRole("button", { name: /^See all \d+ expenses$/ });
    const total = Number((await seeAll.textContent())!.match(/\d+/)![0]);
    await seeAll.click();
    await expect(list).toHaveCount(total);
    await expect(page.getByRole("button", { name: "Show less" })).toBeVisible();
  });

  test("D4 and D5: a new category picks its icon from the name", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget/categories/new");
    await expect(page.getByRole("heading", { level: 1, name: "New category" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create category" })).toBeDisabled();
    await page.getByLabel("Name", { exact: true }).fill("Pets");
    await expect(page.getByText("Picked from the name. Tap to change.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create category" })).toBeEnabled();
  });

  test("D8: the total first, split into categories and anything, then where it comes from (R124)", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget/edit");
    await expect(page.getByRole("heading", { level: 1, name: "Edit budget" })).toBeVisible();
    await expect(page.getByText("Spending money for this budget")).toBeVisible();
    await expect(page.getByText(/^£[\d,.]+ in categories$/)).toBeVisible();
    await expect(page.getByText(/^£[\d,.]+ for anything$/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Where it comes from" })).toBeVisible();
    await expect(page.getByLabel("Income")).toHaveValue(/^£[\d,.]+$/);
    await expect(page.getByLabel("Budget for Grocery")).toHaveValue(/^£[\d,.]+$/);
  });

  test("D13: with a category over, Cover the overspend offers categories with money left and funds", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget/cover");
    await expect(page).toHaveURL(/\/budget\/cover$/);
    await expect(page.getByRole("heading", { name: "Cover the overspend" })).toBeVisible();
    await expect(page.getByText(/Eating out & Socialising £[\d,.]+ over/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Take it from" })).toBeVisible();
    await expect(page.getByLabel("Grocery")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Move £[\d,.]+$/ })).toBeVisible();
  });
});

test.describe("E · Recurring payments", () => {
  test.describe.configure({ mode: "serial" });
  let e: Audit | undefined;

  test.beforeAll(async () => {
    test.skip(stack === null, STACK_MISSING);
    e = await seedAudit(stack!, adminClient(stack!), ["mid-budget", "skipped-setup", "repeat-payer"]);
  });

  test.afterAll(async () => {
    if (e) await dropAudit(e);
  });

  /** Opens `path` as the account the board is shown as (e2e/audit/scenarios.ts). */
  async function openAs(page: Page, baseURL: string, board: string, path: string | ((ids: Record<string, string>) => string)) {
    const err = await openShot(page, baseURL, e!, { flow: "E", board, title: "check", path }, { suffix: "", theme: "light", locale: "en-GB" });
    expect(err).toBeNull();
  }

  test("E1: Back, the title and +, Left to pay and Paid, every row opening its payment", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E1", "/expenses/recurring");
    await expect(page.getByRole("heading", { level: 1, name: "Recurring payments" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Add a recurring payment" })).toHaveAttribute("href", "/expenses/recurring/new");
    await expect(page.getByRole("radio", { name: "Upcoming" })).toBeChecked();
    await expect(page.getByRole("term")).toHaveText(["Left to pay", "Paid"]);
    await expect(page.getByRole("heading", { name: /^Left to pay · by / })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Netflix/ }).first()).toHaveAttribute("href", /^\/expenses\/recurring\/[0-9a-f-]{36}$/);
  });

  test("E2: All groups by how often, with what they cost a month", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E2", "/expenses/recurring?tab=all");
    await expect(page.getByRole("radio", { name: "All" })).toBeChecked();
    await expect(page.getByRole("heading", { name: "Every month" })).toBeVisible();
    await expect(page.getByText(/^£[\d,.]+ a month/)).toBeVisible();
  });

  test("E3 and E5: with nothing set up, Coming up invites you, and Recurring offers suggestions", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E3", "/expenses");
    const coming = page.getByRole("region", { name: "Coming up" });
    await expect(coming.getByRole("heading", { name: "Nothing coming up yet" })).toBeVisible();
    await coming.getByRole("link", { name: "Add a recurring payment" }).click();
    await expect(page).toHaveURL(/\/expenses\/recurring$/);
    await expect(page.getByRole("heading", { name: "Add what you pay regularly" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Council tax" })).toHaveAttribute("href", "/expenses/recurring/new?name=Council%20tax");
  });

  test("E6, E6y: Yes, add it makes it recurring and stays here; Undo brings the card back", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E6y", "/expenses");
    const card = page.getByRole("region", { name: "Is Netflix a monthly payment?" });
    await expect(card).toContainText(/You paid £10\.99 on \d+ \w+, \d+ \w+ and \d+ \w+\./);
    await card.getByRole("button", { name: "Yes, add it" }).click();
    const toast = page.getByRole("status").filter({ hasText: "Netflix is now a recurring payment" });
    await expect(toast).toContainText(/£10\.99 a month · next on/);
    await expect(card).toHaveCount(0);
    await expect(page).toHaveURL(/\/expenses$/);
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(card).toBeVisible();
    await page.reload();
    await expect(card, "the card is back after a reload too: nothing was kept").toBeVisible();
  });

  test("E6n: No says we won't ask again; Undo brings the card back", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E6n", "/expenses");
    const card = page.getByRole("region", { name: "Is Netflix a monthly payment?" });
    await card.getByRole("button", { name: "No" }).click();
    const toast = page.getByRole("status").filter({ hasText: "Okay, we won't ask about Netflix again" });
    await expect(toast).toContainText("It stays a one-off expense");
    await expect(card).toHaveCount(0);
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(card).toBeVisible();
    await page.reload();
    await expect(card).toBeVisible();
  });

  test("E7: a payment shows its amount, name and five rows; Save goes back to Upcoming", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E7", (i) => `/expenses/recurring/${i.ruleNetflix}`);
    await expect(page.getByRole("heading", { level: 1, name: "Recurring payment" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Amount" })).toHaveValue("£10.99");
    await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Netflix");
    for (const row of [/^How often/, /^Next payment/, /^Category/, /^Paid from/, /^Pays off a debt/]) await expect(page.getByRole("button", { name: row })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pause this payment" })).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(/\/expenses\/recurring$/);
  });

  test("E8: a suggestion opens the form with its name and category; Add payment adds it", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E8", `/expenses/recurring/new?name=${encodeURIComponent("Council tax")}`);
    await expect(page.getByRole("heading", { level: 1, name: "New recurring payment" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Housing", pressed: true })).toBeVisible();
    await expect(page.getByText("Suggested because it says council tax")).toBeVisible();
    await page.getByRole("textbox", { name: "Amount" }).fill("150");
    await page.getByRole("button", { name: "Add payment" }).click();
    await expect(page).toHaveURL(/\/expenses\/recurring$/);
    await page.getByRole("radio", { name: "All" }).click();
    await expect(page.getByRole("link", { name: /^Council tax/ })).toContainText("£150.00");
  });
});
