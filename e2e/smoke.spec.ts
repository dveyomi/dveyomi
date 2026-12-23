import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { adminClient, localStack, seedSignedInUser, STACK_MISSING, type SeededUser } from "./session";

// The whole loop on a phone: set up a budget, log an expense, see it on the
// Budget and Expenses tabs, and find it in the export.

const stack = localStack();
if (stack === null) console.warn(`Skipping the smoke test. ${STACK_MISSING}`);
let admin: SupabaseClient;
let user: SeededUser | undefined;

test.beforeAll(async () => {
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  user = await seedSignedInUser(stack!, admin);
});

test.afterAll(async () => {
  if (user) await admin.auth.admin.deleteUser(user.id);
});

/** The Budget card's "Left to spend" figure, as "£2,500.00 left". */
/** The one file in a stored (uncompressed) zip, as src/lib/zip.ts writes it. */
function storedZipEntry(zip: Buffer): string {
  const size = zip.readUInt32LE(18);
  const start = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28);
  return zip.subarray(start, start + size).toString("utf8");
}

async function leftToSpend(page: Page): Promise<string | null> {
  const card = page.locator("section").filter({ visible: true }).filter({ has: page.getByText(en.budget.leftToSpend, { exact: true }) }).first();
  const amount = (await card.textContent())?.match(/Left to spend(£[\d,]+\.\d{2})/);
  return amount ? `${amount[1]} left` : null;
}

test("onboarding → budget → log £12.50 → Budget, Expenses and export agree", async ({ page, context, baseURL }) => {
  await context.addCookies(user!.cookies.map((c) => ({ ...c, url: baseURL! })));

  // A new user without a budget: Budget says so (A6), and Set up budget opens setup (A7).
  await page.goto("/budget");
  await page.getByRole("link", { name: en.setup.setUpBudget }).click();
  await expect(page).toHaveURL(/\/onboarding\?from=later$/);

  // 1 When you get paid: £3,000 each payday.
  await page.getByRole("textbox", { name: en.setup.income }).fill("3000");
  await page.getByRole("button", { name: en.common.continue }).click();

  // 2 Categories: only Grocery.
  await expect(page.getByRole("heading", { name: en.setup.pickTitle })).toBeVisible();
  for (const name of ["Eating out & Socialising", "Transport", "Housing", "Shopping", "Subscription", "Health and fitness"]) {
    // The row is the label: tapping its name unticks it.
    await page.getByText(name, { exact: true }).click();
    await expect(page.getByRole("checkbox", { name })).not.toBeChecked();
  }
  await page.getByRole("button", { name: en.common.continue }).click();

  // 3 A fund: £500 to Holiday each payday.
  await expect(page.getByRole("heading", { name: en.setup.fundTitle })).toBeVisible();
  await page.getByRole("button", { name: en.setup.fundIdeas[1] }).click();
  await page.getByRole("textbox", { name: en.setup.setAside }).fill("500");
  await page.getByRole("button", { name: en.setup.startBudgeting }).click();

  // Budget shows the pool: £3,000 − £500 savings, nothing spent yet.
  await expect(page).toHaveURL(/\/budget/);
  await expect.poll(() => leftToSpend(page)).toBe("£2,500.00 left");

  // + → log £12.50.
  await page.getByRole("navigation", { name: en.shell.mainNav }).getByRole("button", { name: en.shell.addExpense }).click();
  await page.getByRole("link", { name: en.voice.manually }).click();
  await expect(page).toHaveURL(/\/expenses\/new/);
  await page.getByRole("textbox", { name: en.expenseForm.amount }).fill("12.50");
  await page.getByRole("textbox", { name: en.expenseForm.name }).fill("Smoke test lunch");
  await page.getByRole("group", { name: en.expenseForm.category }).getByRole("button", { name: "Grocery" }).click();
  await page.getByRole("button", { name: en.expenseForm.saveShort, exact: true }).click();
  // The save is done once the form has gone.
  await page.waitForURL((url) => !url.pathname.startsWith("/expenses/new"));

  // Left to spend drops by exactly £12.50.
  await page.goto("/budget");
  await expect.poll(() => leftToSpend(page)).toBe("£2,487.50 left");

  // Expenses calendar: today's tile shows £12.50.
  await page.getByRole("navigation", { name: en.shell.mainNav }).getByRole("link", { name: en.shell.tabs.expenses }).click();
  await expect(page).toHaveURL(/\/expenses/);
  const today = page.locator('[aria-current="date"]').filter({ visible: true });
  await expect(today).toHaveAccessibleName(/: £12\.50 spent, 1 expense$/);
  // The tile shows whole pounds (B1); its name says the exact amount.
  await expect(today).toContainText("£13");

  // Settings → Account → Download my data: pocket-data.zip holding that expense (I3, I3d).
  await page.getByRole("navigation", { name: en.shell.mainNav }).getByRole("link", { name: en.shell.tabs.settings }).click();
  await page.getByRole("link", { name: new RegExp(`^${en.prefs.account}`) }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: en.prefs.downloadButton, exact: true }).click()]);
  expect(download.suggestedFilename()).toBe("pocket-data.zip");
  const exported = JSON.parse(storedZipEntry(await readFile((await download.path())!)));
  expect(exported.account.id).toBe(user!.id);
  expect(exported.tables.transactions).toEqual([expect.objectContaining({ name: "Smoke test lunch", amount_pence: 1250 })]);
});
