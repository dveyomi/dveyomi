import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A and I (Task 7) are built from src/components/ds only: no screen of theirs imports the old
 * src/components/ui, which the redesign deletes. Other flows' tasks add their folders here as they move.
 * /settings/feedback is unlinked and still on ui; Task 14 moves it (decisions-for-david, Task 7 fix round 1).
 */
const FLOWS = ["src/app/login", "src/app/onboarding", "src/app/privacy", "src/app/(app)/settings", "src/components/ThemeChooser.tsx"];
const NOT_YET = ["src/app/(app)/settings/feedback/"];

const root = process.cwd();
function files(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((name) => files(join(path, name)));
}

describe("A and I use ds, not the old ui", () => {
  it("no A or I screen imports @/components/ui", () => {
    const found = FLOWS.flatMap((f) => files(join(root, f)))
      .map((p) => relative(root, p))
      .filter((p) => /\.tsx?$/.test(p) && !/\.test\.tsx?$/.test(p) && !NOT_YET.some((n) => p.startsWith(n)))
      .filter((p) => /from "@\/components\/ui(\/[^"]*)?"/.test(readFileSync(join(root, p), "utf8")));
    expect(found).toEqual([]);
  });
});
