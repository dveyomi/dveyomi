import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// A loading.tsx wraps its page and every route under it (Next's loading convention), so an
// /expenses/loading.tsx put the Expenses skeleton on its forms too, which R111 forbids. A tab's
// skeleton lives in a route group holding only that tab's page: expenses/(home)/loading.tsx.

const APP = join(process.cwd(), "src/app");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

const pagesUnder = (dir: string) => files(dir).filter((f) => /\/page\.tsx$/.test(f));

describe("loading.tsx scope (R111)", () => {
  const loadings = files(APP).filter((f) => /\/loading\.tsx$/.test(f));

  it("finds the tab skeletons", () => {
    expect(loadings.map((f) => relative(APP, f)).sort()).toEqual(["(app)/budget/(home)/loading.tsx", "(app)/expenses/(home)/loading.tsx"]);
  });

  it.each(loadings.map((f) => [relative(APP, f), f]))("%s covers only its own page", (_, file) => {
    const dir = join(file, "..");
    expect(pagesUnder(dir).map((p) => relative(dir, p))).toEqual(["page.tsx"]);
  });
});
