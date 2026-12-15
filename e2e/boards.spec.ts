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
  "E · Recurring payments",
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
    await expect(page.getByText(/^£[\d,.]+ spent of £[\d,.]+$/)).toBeVisible();
  });

  test("D1i: the daily line opens how it is worked out, with five rows and Done", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: /a day is worked out$/ }).click();
    const sheet = page.getByRole("dialog", { name: /^£[\d,.]+ a day$/ });
    await expect(sheet.getByRole("listitem")).toHaveCount(5);
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toBeHidden();
  });

  test("D2: a category's ⋯ offers Edit and Delete category", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget");
    await page.getByRole("button", { name: "More for Grocery" }).click();
    await expect(page.getByRole("menuitem", { name: "Edit" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Delete category" })).toBeVisible();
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

  test("D8: setting the budget shows spending money and every category's amount", async ({ page, baseURL }) => {
    await open(page, baseURL!, "/budget/edit");
    await expect(page.getByRole("heading", { level: 1, name: "Edit budget" })).toBeVisible();
    await expect(page.getByLabel("Income")).toHaveValue(/^£[\d,.]+$/);
    await expect(page.getByText("Spending money")).toBeVisible();
    await expect(page.getByLabel("Budget for Grocery")).toHaveValue(/^£[\d,.]+$/);
    await expect(page.getByText(/still to give out|All given out|more than your spending money/)).toBeVisible();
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
