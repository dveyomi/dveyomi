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

describe("no screen opens blank (R111)", () => {
  it("every page shows something while it loads", () => {
    expect(blank.filter((f) => !FINE.includes(f))).toEqual([]);
  });
});
