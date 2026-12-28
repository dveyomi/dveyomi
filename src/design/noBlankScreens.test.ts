import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// R111: no screen opens blank. A page whose Suspense shows nothing while its data loads leaves an empty
// screen for as long as the server takes (over a second far from it), as 30 screens did until 27 Dec.

const APP = join(process.cwd(), "src/app");
const blank = readdirSync(APP, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith("page.tsx"))
  .filter((f) => /fallback=\{\s*null\s*\}|<Suspense>/.test(readFileSync(join(APP, f), "utf8")))
  .sort();

/** Not screens that load your data: sign-in and setup, and the component gallery. */
const FINE = ["login/page.tsx", "onboarding/page.tsx", "design/page.tsx"];
/** Still to do, in the next pull request. This list only gets shorter. */
const WAITING = [
  "(app)/budget/[categoryId]/edit/page.tsx",
  "(app)/budget/categories/new/page.tsx",
  "(app)/budget/cover/page.tsx",
  "(app)/budget/debts/[debtId]/edit/page.tsx",
  "(app)/budget/debts/[debtId]/page.tsx",
  "(app)/budget/debts/new/page.tsx",
  "(app)/budget/debts/paid-off/page.tsx",
  "(app)/budget/edit/page.tsx",
  "(app)/budget/funds/[fundId]/edit/page.tsx",
  "(app)/budget/funds/[fundId]/page.tsx",
  "(app)/budget/funds/[fundId]/trip/page.tsx",
  "(app)/budget/funds/new/page.tsx",
  "(app)/budget/move/page.tsx",
  "(app)/expenses/cash/[id]/page.tsx",
  "(app)/expenses/cash/new/page.tsx",
  "(app)/expenses/trips/[id]/before/page.tsx",
  "(app)/expenses/trips/[id]/cash/page.tsx",
  "(app)/expenses/trips/[id]/edit/page.tsx",
  "(app)/expenses/trips/[id]/stops/[stopId]/page.tsx",
  "(app)/expenses/trips/new/page.tsx",
  "(app)/expenses/trips/page.tsx",
  "(app)/expenses/voice/page.tsx",
  "(app)/review/page.tsx",
  "(app)/review/split/page.tsx",
  "(app)/settings/account/page.tsx",
  "(app)/settings/dates/page.tsx",
  "(app)/settings/import/page.tsx",
  "(app)/settings/language/page.tsx",
];

describe("no screen opens blank (R111)", () => {
  it("every page shows something while it loads", () => {
    expect(blank.filter((f) => !FINE.includes(f))).toEqual(WAITING);
  });
});
