import { readFileSync } from "node:fs";
import { globSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Spacing is on the scale 2, 4, 8, 12, 16, 20, 24, 28, 32 (and larger whole steps for layout), decided
 * 28 Dec (docs/design/audit/2026-12-28-off-system-values.md). In Tailwind that is 0.5 or a whole number:
 * `--spacing` is 4px, so `p-3.5` is 14 and `gap-1.5` is 6, which the scale doesn't have. This fails on any
 * padding, margin, gap or offset at an in-between step. Sizes (`size-`, `w-`, `h-`) aren't spacing.
 */
const SPACING =
  /(?<![\w-])-?(?:p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|bottom|left|right|start|end|scroll-p|scroll-m)-(\d+\.\d+)(?![\w.])/g;

function offScale(source: string): string[] {
  return [...source.matchAll(SPACING)].filter((m) => m[1] !== "0.5").map((m) => m[0]);
}

describe("spacing scale", () => {
  it("finds an in-between step and lets 0.5 and whole steps through", () => {
    expect(offScale('className="gap-1.5 px-3.5 -mt-1.25 py-0.5 p-4 size-5.5 w-2.5"')).toEqual([
      "gap-1.5",
      "px-3.5",
      "-mt-1.25",
    ]);
  });

  it("no app file uses a spacing step that isn't on the scale", () => {
    const files = globSync("src/**/*.{ts,tsx}").filter((f) => !/\.test\.tsx?$/.test(f));
    const found = files.flatMap((f) => offScale(readFileSync(f, "utf8")).map((v) => `${f}: ${v}`));
    expect(found).toEqual([]);
  });
});
