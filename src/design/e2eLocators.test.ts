import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// With cacheComponents Next keeps hidden copies of screens in the DOM (Activity, and streamed content not
// yet revealed), and a CSS `page.locator()` matches them too: the bills-chip test failed at random on a
// hidden copy (node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md, "end-to-end testing").
// Every `page.locator(...)` in a spec is filtered to visible copies; getByRole already skips hidden ones.
const E2E = path.resolve(import.meta.dirname, "..", "..", "e2e");

describe("e2e locators exclude hidden copies", () => {
  it("every page.locator(...) in a spec has .filter({ visible: true }) (except <html>)", () => {
    const offenders = readdirSync(E2E)
      .filter((f) => f.endsWith(".spec.ts"))
      .flatMap((f) =>
        readFileSync(path.join(E2E, f), "utf8")
          .split("\n")
          .map((line, i) => [line, i + 1] as const)
          .filter(([line]) => /page\.locator\(/.test(line) && !/page\.locator\("html"\)/.test(line) && !/visible: true/.test(line))
          .map(([, n]) => `${f}:${n}`),
      );
    expect(offenders).toEqual([]);
  });
});
