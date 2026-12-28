import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A server file (a page, a layout, a server component) may render a "use client" component but never call
 * a function from a "use client" file: on the server it's only a reference, and the page throws "Attempted to
 * call … from the server" (F6's page did with a filter it imported from MoveToFunds). Shared helpers go in a
 * file without "use client" (docs/design-system-rules.md §11).
 */
const root = process.cwd();
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
const isClient = (source: string) => /^\s*["']use client["']/.test(source);
const isServerAction = (source: string) => /^\s*["']use server["']/.test(source);
function resolve(spec: string): string | null {
  if (!spec.startsWith("@/")) return null;
  const base = join(root, "src", spec.slice(2));
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) if (existsSync(base + ext)) return base + ext;
  return null;
}

describe("server files call no client functions", () => {
  it("imports only components (capitalised) and types from a use-client file", () => {
    const bad: string[] = [];
    for (const path of files(join(root, "src", "app"))) {
      const source = readFileSync(path, "utf8");
      if (isClient(source) || isServerAction(source)) continue;
      for (const m of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*"([^"]+)"/g)) {
        const target = resolve(m[2]);
        if (!target || !isClient(readFileSync(target, "utf8"))) continue;
        const names = m[1].split(",").map((n) => n.trim()).filter((n) => n && !n.startsWith("type "));
        for (const n of names) if (/^[a-z]/.test(n)) bad.push(`${relative(root, path)}: ${n} from ${m[2]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
