import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// R131: one toast. The ds Toast is the only one; screens never time it themselves.
const SRC = path.join(import.meta.dirname, "..");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}
const files = walk(SRC);
const rel = (f: string) => path.relative(SRC, f);

describe("one toast (R131)", () => {
  it("has one Toast component, in src/components/ds", () => {
    expect(files.filter((f) => path.basename(f) === "Toast.tsx").map(rel)).toEqual([path.join("components", "ds", "Toast.tsx")]);
  });

  it("every toast is the ds one: nothing imports a Toast from anywhere else", () => {
    const found = files.filter((f) => /import\s*{[^}]*\bToast\b[^}]*}\s*from\s*"(?!@\/components\/ds")[^"]+"/.test(readFileSync(f, "utf8")));
    expect(found.map(rel)).toEqual([]);
  });

  it("no screen times its toast: a file that renders a Toast has no setTimeout of its own", () => {
    const found = files.filter((f) => !f.endsWith(path.join("ds", "Toast.tsx")) && /<Toast\b/.test(readFileSync(f, "utf8")) && /setTimeout\(/.test(readFileSync(f, "utf8")));
    expect(found.map(rel)).toEqual([]);
  });

  // A toast that has gone stays gone until its key changes, so a screen that shows a second one with
  // the same component instance would show nothing (BudgetOverview and the review did, fix round 1).
  it("every <Toast outside ds and the gallery has a key", () => {
    const found = files
      .filter((f) => !f.includes(path.join("components", "ds") + path.sep) && !f.includes(path.join("app", "design") + path.sep))
      .flatMap((f) => [...readFileSync(f, "utf8").matchAll(/<Toast\b[\s\S]*?\/>/g)].filter((m) => !/\bkey=/.test(m[0])).map(() => rel(f)));
    expect(found).toEqual([]);
  });

  it("the guard sees a keyless toast (guards the regex)", () => {
    const keyless = '<Toast message="Saved" />';
    expect([...keyless.matchAll(/<Toast\b[\s\S]*?\/>/g)].filter((m) => !/\bkey=/.test(m[0]))).toHaveLength(1);
  });

  // A failed Undo is said on the screen, never in a toast (R131; the voice Undo's error toast went, 22 Dec).
  it("no toast is an error: Toast has no error prop and no screen passes one", () => {
    const found = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/<Toast\b[\s\S]*?\/>/g)].filter((m) => /\s(error)(=|\s|\/>)/.test(m[0].replace(/\{[^{}]*\}/g, "{}"))).map(() => rel(f)));
    expect(found).toEqual([]);
    expect(readFileSync(path.join(SRC, "components", "ds", "Toast.tsx"), "utf8")).not.toMatch(/\berror\?:/);
  });

  it("the error guard sees an error toast but not an onUndo that sets an error (guards the regex)", () => {
    const strip = (t: string) => t.replace(/\{[^{}]*\}/g, "{}");
    expect(/\s(error)(=|\s|\/>)/.test(strip('<Toast key="a" error message="x" />'))).toBe(true);
    expect(/\s(error)(=|\s|\/>)/.test(strip('<Toast key="a" onUndo={() => setError(e.error)} />'))).toBe(false);
  });

  it("Toast is never imported under another name", () => {
    const found = files.filter((f) => /import\s*{[^}]*\bToast\s+as\b/.test(readFileSync(f, "utf8")));
    expect(found.map(rel)).toEqual([]);
  });

  it("nothing else is a toast by look: role=status on the inverse surface is only ds Toast", () => {
    const found = files.filter((f) => !f.endsWith(path.join("ds", "Toast.tsx")) && /role="status"/.test(readFileSync(f, "utf8")) && /\bbg-inverse\b/.test(readFileSync(f, "utf8")));
    expect(found.map(rel)).toEqual([]);
  });
});
