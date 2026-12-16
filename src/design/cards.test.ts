import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A white card is the ds `Card` or `ListCard` (docs/design-system-rules.md §9): a screen never writes
 * `bg-card … shadow-card` itself, so the card can change in one place. Task 10 found seven such cards in B.
 * The files below are other flows' and still do it; each flow's task moves them to ds and takes them off.
 */
const NOT_YET: string[] = [
  "src/app/(app)/review/ReviewContent.tsx",
  "src/app/design/DsGallery2.tsx",
  "src/components/BudgetLoading.tsx",
  "src/components/BudgetPlan.tsx",
  "src/components/CategoryLoading.tsx",
  "src/components/CategoryScreen.tsx",
  "src/components/CoverOverspend.tsx",
  "src/components/ReviewScreens.tsx",
  "src/components/SpendingTab.tsx",
];

const root = process.cwd();
/** A line whose classes make the card's look: its fill and its shadow together. */
const buildsCard = (source: string) => source.split("\n").some((line) => /\bbg-card\b/.test(line) && /\bshadow-card\b/.test(line));
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

describe("cards come from ds", () => {
  it("no screen builds a card from bg-card and shadow-card", () => {
    const handBuilt = files(join(root, "src"))
      .map((p) => relative(root, p))
      .filter((p) => !p.startsWith("src/components/ds/") && !p.startsWith("src/components/ui/"))
      .filter((p) => buildsCard(readFileSync(join(root, p), "utf8")));
    expect(handBuilt.filter((p) => !NOT_YET.includes(p))).toEqual([]);
  });

  it("the list of files still to move is up to date", () => {
    const still = NOT_YET.filter((p) => buildsCard(readFileSync(join(root, p), "utf8")));
    expect(still).toEqual(NOT_YET);
  });
});
