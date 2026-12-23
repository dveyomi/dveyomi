import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { dropAudit, openShot, seedAudit, type Audit } from "./audit/harness";
import { ANY, anyNumber, rx } from "./audit/say";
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
    await expect(page.getByRole("heading", { level: 1, name: en.budget.title })).toBeVisible();
    await expect(page.getByRole("radio", { name: en.budget.tabs.spending })).toBeChecked();
    await expect(page.getByText(en.budget.leftToSpend, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: rx(en.budget.perDayHow(ANY)) })).toHaveText(rx(en.budget.perDayLine(ANY, ANY), "start"));
    await expect(page.getByRole("link", { name: rx(en.ds.billsBy(ANY, ANY), "within") })).toHaveAttribute("href", "/expenses/recurring");
    await expect(page.getByRole("heading", { name: en.budget.categoriesHeading })).toBeVisible();
    await expect(page.getByRole("link", { name: en.budget.addCategory })).toHaveAttribute("href", "/budget/categories/new");
  });

  test("D1t: tapping the bar shows what was spent", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: en.ds.showSpent }).click();
    await expect(page.getByText(rx(en.ds.spentFromBudget(ANY, ANY)))).toBeVisible();
  });

  test("D1i: the daily line opens how it is worked out, with five rows and Done", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: rx(en.budget.perDayHow(ANY)) }).click();
    const sheet = page.getByRole("dialog", { name: rx(en.budget.perDay(ANY)) });
    await expect(sheet.getByRole("listitem")).toHaveCount(5);
    await sheet.getByRole("button", { name: en.common.done }).click();
    await expect(sheet).toBeHidden();
  });

  test("D2: a category in use's ⋯ offers Edit, Move money and Remove from budget, never Delete (R138)", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: en.budget.moreFor("Grocery") }).click();
    await expect(page.getByRole("menuitem", { name: en.category.edit })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: en.budget.moveMoney })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: en.category.removeFromBudget })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: en.category.deleteCategory })).toHaveCount(0);
  });

  test("D3 and D3e: a category's own screen shows five expenses, then all of them in place", async ({ page, baseURL }) => {
    await open(page, baseURL!, (i) => `/budget/${i.catEating}`);
    await expect(page.getByRole("heading", { level: 1, name: "Eating out & Socialising" })).toBeVisible();
    const list = page.getByRole("region", { name: en.category.expenses }).getByRole("listitem");
    await expect(list).toHaveCount(5);
    const seeAll = page.getByRole("button", { name: rx(en.category.seeAllExpenses(anyNumber)) });
    const total = Number((await seeAll.textContent())!.match(/\d+/)![0]);
    await seeAll.click();
    await expect(list).toHaveCount(total);
    await expect(page.getByRole("button", { name: en.ds.showLess })).toBeVisible();
  });

  test("D4 and D5: a new category picks its icon from the name", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget/categories/new");
    await expect(page.getByRole("heading", { level: 1, name: en.category.newTitle })).toBeVisible();
    await expect(page.getByRole("button", { name: en.category.createCategory })).toBeDisabled();
    await page.getByLabel(en.category.name, { exact: true }).fill("Pets");
    await expect(page.getByText(en.category.iconHint)).toBeVisible();
    await expect(page.getByRole("button", { name: en.category.createCategory })).toBeEnabled();
  });

  test("D8: the total first, split into categories and anything, then where it comes from (R124)", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget/edit");
    await expect(page.getByRole("heading", { level: 1, name: en.budget.editTitle })).toBeVisible();
    await expect(page.getByText(en.editor.spendingForBudget)).toBeVisible();
    await expect(page.getByText(rx(en.editor.inCategories(ANY)))).toBeVisible();
    await expect(page.getByText(rx(en.editor.forAnything(ANY)))).toBeVisible();
    await expect(page.getByRole("heading", { name: en.editor.whereFrom })).toBeVisible();
    await expect(page.getByLabel(en.editor.income)).toHaveValue(/^£[\d,.]+$/);
    await expect(page.getByLabel(en.editor.amountFor("Grocery"))).toHaveValue(/^£[\d,.]+$/);
  });

  test("D13: with a category over, Cover the overspend offers categories with money left and funds", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget/cover");
    await expect(page).toHaveURL(/\/budget\/cover$/);
    await expect(page.getByRole("heading", { name: en.budget.coverTitle })).toBeVisible();
    await expect(page.getByText(rx(`Eating out & Socialising ${en.budget.over(ANY)}`, "within"))).toBeVisible();
    await expect(page.getByRole("heading", { name: en.budget.takeItFrom })).toBeVisible();
    await expect(page.getByLabel("Grocery")).toBeVisible();
    await expect(page.getByRole("button", { name: rx(en.budget.moveAmount(ANY)) })).toBeVisible();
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
    await expect(page.getByRole("heading", { level: 1, name: en.recurring.title })).toBeVisible();
    await expect(page.getByRole("link", { name: en.recurring.addLabel })).toHaveAttribute("href", "/expenses/recurring/new");
    await expect(page.getByRole("radio", { name: en.recurring.upcoming.tabs.upcoming })).toBeChecked();
    await expect(page.getByRole("term")).toHaveText([en.recurring.upcoming.leftToPay, en.recurring.upcoming.paid]);
    await expect(page.getByRole("heading", { name: rx(en.recurring.upcoming.leftToPayHeading(ANY)) })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Netflix/ }).first()).toHaveAttribute("href", /^\/expenses\/recurring\/[0-9a-f-]{36}$/);
  });

  test("E2: All groups by how often, with what they cost a month", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E2", "/expenses/recurring?tab=all");
    await expect(page.getByRole("radio", { name: en.recurring.upcoming.tabs.all })).toBeChecked();
    await expect(page.getByRole("heading", { name: en.recurring.upcoming.groups.monthly })).toBeVisible();
    await expect(page.getByText(rx(en.recurring.upcoming.totals(ANY, null), "start"))).toBeVisible();
  });

  test("E3 and E5: with nothing set up, Coming up invites you, and Recurring offers suggestions", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E3", "/expenses");
    const coming = page.getByRole("region", { name: en.recurring.upcoming.comingUp });
    await expect(coming.getByRole("heading", { name: en.recurring.upcoming.nothingComing })).toBeVisible();
    await coming.getByRole("link", { name: en.recurring.upcoming.addRecurring }).click();
    await expect(page).toHaveURL(/\/expenses\/recurring$/);
    await expect(page.getByRole("heading", { name: en.recurring.upcoming.firstTitle })).toBeVisible();
    await expect(page.getByRole("link", { name: "Council tax" })).toHaveAttribute("href", "/expenses/recurring/new?name=Council%20tax");
  });

  test("E6, E6y: Yes, add it makes it recurring and stays here; Undo brings the card back", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E6y", "/expenses");
    const card = page.getByRole("region", { name: en.recurring.ask.question("Netflix", "monthly") });
    await expect(card).toContainText(rx(en.recurring.ask.paidOn("£10.99", [ANY, ANY, ANY]), "within"));
    await card.getByRole("button", { name: en.recurring.ask.yes }).click();
    const toast = page.getByRole("status").filter({ hasText: en.recurring.ask.added("Netflix") });
    await expect(toast).toContainText(en.recurring.ask.addedLine("£10.99", "monthly", ANY).split(ANY)[0]);
    await expect(card).toHaveCount(0);
    await expect(page).toHaveURL(/\/expenses$/);
    await toast.getByRole("button", { name: en.ds.undo }).click();
    await expect(card).toBeVisible();
    await page.reload();
    await expect(card, "the card is back after a reload too: nothing was kept").toBeVisible();
  });

  test("E6n: No says we won't ask again; Undo brings the card back", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E6n", "/expenses");
    const card = page.getByRole("region", { name: en.recurring.ask.question("Netflix", "monthly") });
    await card.getByRole("button", { name: en.recurring.ask.no }).click();
    const toast = page.getByRole("status").filter({ hasText: en.recurring.ask.dismissed("Netflix") });
    await expect(toast).toContainText(en.recurring.ask.dismissedLine);
    await expect(card).toHaveCount(0);
    await toast.getByRole("button", { name: en.ds.undo }).click();
    await expect(card).toBeVisible();
    await page.reload();
    await expect(card).toBeVisible();
  });

  test("E7: a payment shows its amount, name and five rows; Save goes back to Upcoming", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E7", (i) => `/expenses/recurring/${i.ruleNetflix}`);
    await expect(page.getByRole("heading", { level: 1, name: en.recurring.form.detailTitle })).toBeVisible();
    await expect(page.getByRole("textbox", { name: en.recurring.form.amount })).toHaveValue("£10.99");
    await expect(page.getByRole("textbox", { name: en.recurring.form.name })).toHaveValue("Netflix");
    for (const row of [en.recurring.form.howOften, en.recurring.form.nextPayment, en.recurring.form.category, en.recurring.form.paidFrom, en.recurring.form.paysOffDebt].map((w) => rx(w, "start"))) await expect(page.getByRole("button", { name: row })).toBeVisible();
    await expect(page.getByRole("button", { name: en.recurring.form.pause })).toBeVisible();
    await page.getByRole("button", { name: en.recurring.form.save }).click();
    await expect(page).toHaveURL(/\/expenses\/recurring$/);
  });

  test("E8: a suggestion opens the form with its name and category; Add payment adds it", async ({ page, baseURL }) => {
    await openAs(page, baseURL!, "E8", `/expenses/recurring/new?name=${encodeURIComponent("Council tax")}`);
    await expect(page.getByRole("heading", { level: 1, name: en.recurring.form.newTitle })).toBeVisible();
    await expect(page.getByRole("button", { name: "Housing", pressed: true })).toBeVisible();
    await expect(page.getByText(en.recurring.form.suggested("Council tax"))).toBeVisible();
    await page.getByRole("textbox", { name: en.recurring.form.amount }).fill("150");
    await page.getByRole("button", { name: en.recurring.form.add }).click();
    await expect(page).toHaveURL(/\/expenses\/recurring$/);
    await page.getByRole("radio", { name: en.recurring.upcoming.tabs.all }).click();
    await expect(page.getByRole("link", { name: /^Council tax/ })).toContainText("£150.00");
  });
});
