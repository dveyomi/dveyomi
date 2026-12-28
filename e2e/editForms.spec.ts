import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { dropAudit, openShot, seedAudit, type Audit } from "./audit/harness";
import { adminClient, localStack, STACK_MISSING } from "./session";

// An edit form opened again after a save shows what was saved. Next first shows the screen as it was last
// loaded, then sends the saved values; a form that kept its first values stayed one save behind (a budget
// amount saved as £220 reopened as £200, and saving again put £200 back).

const stack = localStack();
let audit: Audit | undefined;

test.beforeAll(async () => {
  test.skip(stack === null, STACK_MISSING);
  const admin: SupabaseClient = adminClient(stack!);
  audit = await seedAudit(stack!, admin, ["mid-budget"]);
});

test.afterAll(async () => {
  if (audit) await dropAudit(audit);
});

async function open(page: Page, baseURL: string, path: string | ((ids: Record<string, string>) => string)) {
  const err = await openShot(page, baseURL, audit!, { flow: "D", board: "", title: "edit forms", path }, { suffix: "", theme: "light", locale: "en-GB" });
  expect(err).toBeNull();
}

test("Edit category reopens with the amount just saved", async ({ page, baseURL }) => {
  await open(page, baseURL!, "/budget");
  const amount = page.getByRole("textbox", { name: en.category.budgetEach });
  const openForm = async () => {
    await page.getByRole("button", { name: en.budget.moreFor("Transport") }).click();
    await page.getByRole("menuitem", { name: en.category.edit }).click();
  };
  await openForm();
  for (const next of ["200", "220"]) {
    await amount.fill(next);
    await page.getByRole("button", { name: en.category.saveChanges }).click();
    await page.waitForURL(/\/budget$/);
    await openForm();
    await expect(amount).toHaveValue(`£${next}`);
    await expect(page.getByRole("button", { name: en.category.saveChanges })).toBeDisabled();
  }
});

test("Edit fund reopens with the name just saved", async ({ page, baseURL }) => {
  await open(page, baseURL!, (ids) => `/budget/funds/${ids.fundEmergency}`);
  let name = "Emergency savings";
  const field = page.getByRole("textbox", { name: en.category.name });
  const openForm = async () => {
    await page.getByRole("button", { name: en.saving.moreFor(name) }).click();
    await page.getByRole("menuitem", { name: en.saving.editShort }).click();
  };
  await openForm();
  for (const next of ["Rainy day", "Rainy days"]) {
    await field.fill(next);
    await page.getByRole("button", { name: en.category.saveChanges }).click();
    await page.waitForURL((url) => !url.pathname.endsWith("/edit"));
    name = next;
    await openForm();
    await expect(field).toHaveValue(next);
  }
});

test("Edit expense reopens with the amount just saved", async ({ page, baseURL }) => {
  await open(page, baseURL!, (ids) => `/budget/${ids.catGrocery}`);
  const amount = page.getByRole("textbox", { name: en.expenseForm.amount });
  const openForm = () => page.getByRole("link", { name: /Waitrose/ }).first().click();
  await openForm();
  for (const next of ["31.10", "32.20"]) {
    await amount.fill(next);
    await page.getByRole("button", { name: en.expenseForm.saveShort, exact: true }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/expenses/"));
    await openForm();
    await expect(amount).toHaveValue(`£${next}`);
  }
});
