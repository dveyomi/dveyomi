import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { enGB as en } from "../src/i18n/messages";
import { dropAudit, openShot, seedAudit, type Audit } from "./audit/harness";
import { ANY, rx } from "./audit/say";
import { adminClient, localStack, STACK_MISSING } from "./session";

// An add screen opened again after a save is empty. Next keeps a visited screen alive, so these reopened
// filled in with what was just added, and Save added it a second time (Add by voice, David, 28 Dec).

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

/** Moves inside the app, as a tap on a link does; page.goto would load everything afresh. */
const go = (page: Page, path: string) => page.evaluate((p) => (window as unknown as { next: { router: { push: (to: string) => void } } }).next.router.push(p), path);

async function open(page: Page, baseURL: string, path: string) {
  const err = await openShot(page, baseURL, audit!, { flow: "D", board: "", title: "add forms", path: "/budget" }, { suffix: "", theme: "light", locale: "en-GB" });
  expect(err).toBeNull();
  await go(page, path);
}
/** Opens it again, past its loading state, which is always empty. */
async function reopen(page: Page, path: string) {
  await go(page, path);
  await page.waitForTimeout(1_200);
}
const left = (page: Page, path: string) => page.waitForURL((url) => url.pathname !== path);

test("Add by voice opens empty after a save, and Back from checking returns to what was said", async ({ page, baseURL }) => {
  const path = "/expenses/voice";
  await open(page, baseURL!, path);
  const said = page.getByRole("textbox", { name: en.voice.label });
  await said.fill("Tesco 34.20");
  await page.getByRole("button", { name: en.voice.read }).click();
  const save = page.getByRole("button", { name: en.voice.save(1) });
  await expect(save).toBeVisible();
  await page.getByRole("button", { name: en.common.back }).click();
  await expect(said).toHaveValue("Tesco 34.20");
  await page.getByRole("button", { name: en.voice.read }).click();
  await save.click();
  await left(page, path);
  await reopen(page, path);
  await expect(said).toHaveValue("");
  await expect(save).toHaveCount(0);
});

test("Undo after a voice save brings the expense back to check, and it can be saved again", async ({ page, baseURL }) => {
  const path = "/expenses/voice";
  await open(page, baseURL!, path);
  await page.getByRole("textbox", { name: en.voice.label }).fill("Boots 8.99");
  await page.getByRole("button", { name: en.voice.read }).click();
  const save = page.getByRole("button", { name: en.voice.save(1) });
  await save.click();
  await left(page, path);
  await page.getByRole("button", { name: en.ds.undo }).click();
  await expect(save).toBeEnabled();
  await save.click();
  await left(page, path);
  await reopen(page, path);
  await expect(page.getByRole("textbox", { name: en.voice.label })).toHaveValue("");
});

for (const [what, path, button] of [
  ["New fund", "/budget/funds/new", en.saving.addFund],
  ["New debt", "/budget/debts/new", en.debts.addDebt],
] as const) {
  test(`${what} opens empty after a save`, async ({ page, baseURL }) => {
    await open(page, baseURL!, path);
    const name = page.getByRole("textbox", { name: en.category.name });
    await name.fill(`Second ${what}`);
    if (what === "New debt") {
      await page.getByRole("button", { name: rx(en.debts.leftNow, "start") }).click();
      await page.getByRole("dialog").getByRole("textbox").fill("50");
      await page.getByRole("button", { name: en.common.done }).click();
    }
    await page.getByRole("button", { name: button }).click();
    await left(page, path);
    await reopen(page, path);
    await expect(name).toHaveValue("");
  });
}

test("New recurring payment opens empty after a save", async ({ page, baseURL }) => {
  const path = "/expenses/recurring/new";
  await open(page, baseURL!, path);
  const amount = page.getByRole("textbox", { name: en.recurring.form.amount });
  await amount.fill("7.77");
  await page.getByRole("textbox", { name: en.recurring.form.name }).fill("Magazine");
  await page.getByRole("button", { name: "Grocery" }).first().click();
  await page.getByRole("button", { name: en.recurring.form.add }).click();
  await left(page, path);
  await reopen(page, path);
  await expect(amount).toHaveValue("");
});

test("Saving opens empty after a save", async ({ page, baseURL }) => {
  const path = "/expenses/new";
  await open(page, baseURL!, `${path}?entry=saving`);
  const amount = page.getByRole("tabpanel", { name: en.expenseForm.entryTypes.saving }).getByRole("textbox").first();
  await amount.fill("5");
  await page.getByRole("button", { name: rx(en.expenseForm.setAsideAmount(ANY)) }).click();
  await left(page, path);
  await reopen(page, `${path}?entry=saving`);
  await expect(amount).toHaveValue("");
});
