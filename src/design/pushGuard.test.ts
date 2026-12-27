import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
const scripts: Record<string, string> = JSON.parse(read("package.json")).scripts;

/** The commands GitHub's first job runs after installing, as written in checks.yml. */
function githubSteps(): string[] {
  const job = read(".github/workflows/checks.yml").split(/^\s+name: Database tests/m)[0] ?? "";
  return [...job.matchAll(/^\s+- run: (.+)$/gm)].map((m) => m[1]!.trim()).filter((r) => r !== "npm ci");
}
const steps = (script: string) => script.split("&&").map((s) => s.trim());

describe("checking before a push (AGENTS.md, Before you write code)", () => {
  it("npm run check runs exactly what GitHub runs on every pull request, in the same order", () => {
    expect(githubSteps()).toEqual(["npx next typegen", "npx tsc --noEmit", "npm run lint", "npm run unused", "npm test"]);
    expect(steps(scripts.check ?? "")).toEqual(githubSteps());
  });

  it("the push guard runs the quick part (types, lint, unused code) and turns itself on at npm install", () => {
    expect(steps(scripts["check:push"] ?? "")).toEqual(githubSteps().slice(0, 4));
    expect(scripts.prepare).toMatch(/git config core\.hooksPath \.githooks/);
    const hook = read(".githooks/pre-push");
    expect(hook).toMatch(/^#!\/bin\/sh/);
    expect(hook).toMatch(/npm run -s check:push/);
    expect(statSync(path.join(root, ".githooks/pre-push")).mode & 0o111, "the hook must be executable").not.toBe(0);
  });
});
