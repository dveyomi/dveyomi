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
