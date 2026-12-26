// @vitest-environment node
import { existsSync } from "node:fs";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import limits from "../../code-limits.json";

/**
 * ESLint stops new code over the limits (eslint.config.mjs). This checks the list of files that were already
 * over: ESLint only knows each file's worst score, so without it a second tangled function could join the
 * first, and entries no longer needed would stay.
 */
type Over = { complexity?: number[]; lines?: number };
const exceptions: Record<string, Over> = limits.exceptions;

async function measure(files: string[]): Promise<Record<string, Over>> {
  const eslint = new ESLint({ overrideConfig: { rules: { complexity: ["error", limits.complexity], "max-lines": ["error", limits.lines] } } });
  const results = await eslint.lintFiles(files);
  return Object.fromEntries(
    results.map((r) => {
      const scores = r.messages.filter((m) => m.ruleId === "complexity").map((m) => Number(/complexity of (\d+)/.exec(m.message)![1]));
      const long = r.messages.find((m) => m.ruleId === "max-lines");
      return [
        r.filePath.replaceAll("\\", "/").replace(`${process.cwd().replaceAll("\\", "/")}/`, ""),
        { ...(scores.length ? { complexity: scores.toSorted((a, b) => b - a) } : {}), ...(long ? { lines: Number(/\((\d+)\)/.exec(long.message)![1]) } : {}) },
      ];
    }),
  );
}

describe("code-limits.json", () => {
  it("lists only files that exist and are still over, and none has got worse", async () => {
    const files = Object.keys(exceptions);
    expect(files.filter((f) => !existsSync(f))).toEqual([]);
    const now = await measure(files);
    const wrong = files.flatMap((file) => {
      const was = exceptions[file];
      const is = now[file];
      const scores = is.complexity ?? [];
      return [
        ...(was.complexity && scores.length === 0 ? [`${file}: no function is over ${limits.complexity} now, remove its complexity`] : []),
        ...(scores.length > (was.complexity?.length ?? 0) ? [`${file}: another function is over ${limits.complexity}, split it`] : []),
        ...(scores.some((n, i) => n > (was.complexity?.[i] ?? Infinity)) ? [`${file}: a function got more tangled (${scores.join(", ")})`] : []),
        ...(was.lines && !is.lines ? [`${file}: within ${limits.lines} lines now, remove its lines`] : []),
      ];
    });
    expect(wrong).toEqual([]);
  }, 60_000);
});
