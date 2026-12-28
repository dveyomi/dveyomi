import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * With cacheComponents, Next keeps a visited screen alive, so a form that takes its starting values from the link
 * (?date=, ?place=, ?name=) would reopen with the last visit's values. Each such screen keys its form by the link.
 * Add a screen here when its form starts from search params.
 */
const SCREENS: [file: string, keyed: RegExp][] = [
  ["src/app/(app)/expenses/new/NewExpenseContent.tsx", /<AddEntryTabs\s+key=\{entryKey\(params\)\}/],
  ["src/app/(app)/expenses/trips/new/NewTripContent.tsx", /<NewTripForm\s+key=\{/],
  ["src/app/(app)/expenses/cash/new/NewWithdrawalContent.tsx", /<WithdrawalForm\s+key=\{tripId/],
  ["src/app/(app)/expenses/recurring/new/page.tsx", /<NewRecurringPayment\s+key=\{initialName\}/],
];

describe("forms that start from their link get a fresh copy per link", () => {
  for (const [file, keyed] of SCREENS) {
    it(file, () => expect(readFileSync(file, "utf8")).toMatch(keyed));
  }
});

/**
 * An edit form keeps the values it opened with, and Next opens a visited screen with its last copy before sending what's
 * saved now. Each is keyed by the saved values, so it never shows, or saves back, the ones before the last save.
 */
const EDIT_SCREENS: [file: string, form: string][] = [
  ["src/app/(app)/budget/[categoryId]/edit/page.tsx", "CategoryForm"],
  ["src/app/(app)/budget/edit/EditContent.tsx", "BudgetPlan"],
  ["src/app/(app)/budget/funds/[fundId]/edit/page.tsx", "FundForm"],
  ["src/app/(app)/budget/debts/[debtId]/edit/page.tsx", "DebtForm"],
  ["src/app/(app)/expenses/[id]/EditExpenseContent.tsx", "ExpenseForm"],
  ["src/app/(app)/expenses/cash/[id]/page.tsx", "WithdrawalForm"],
  ["src/app/(app)/expenses/recurring/[id]/page.tsx", "RecurringPayment"],
  ["src/app/(app)/expenses/trips/[id]/edit/page.tsx", "TripEditForm"],
];

describe("edit forms get a fresh copy when what's saved changes", () => {
  for (const [file, form] of EDIT_SCREENS) {
    it(file, () => expect(readFileSync(file, "utf8")).toMatch(new RegExp(`<${form}\\s+key=\\{savedKey\\(`)));
  }
});
