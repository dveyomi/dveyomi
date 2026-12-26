import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// iPhone Safari zooms the whole screen into a text field whose text is under 16 px when you tap it
// (David's recording, 26 Dec: "Your bank took" on Take out cash). Every field the keyboard opens for
// sets its own text size, a token of 16 px or more (read from tokens.css, so a token turned back to
// 15 px fails here).
const SRC = path.resolve(import.meta.dirname, "..");
/** The text sizes in tokens.css (phone values, the first of each) that are 16 px or more. */
const tokens = readFileSync(path.join(SRC, "design", "tokens.css"), "utf8");
const sizes = new Map<string, number>();
for (const m of tokens.matchAll(/--text-([a-z-]+):\s*(\d+)px;/g)) if (!sizes.has(m[1])) sizes.set(m[1], Number(m[2]));
const bigEnough = [...sizes].filter(([, px]) => px >= 16).map(([name]) => name);
const BIG_ENOUGH = new RegExp(`\\btext-(${bigEnough.join("|")})\\b`);
const NO_KEYBOARD = /type="(checkbox|radio|file|hidden)"|\bsr-only\b/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [full] : [];
  });
}

/**
 * The class text a field ends up with: its own, plus any constant it pulls in with `${name}` or
 * `${name[...]...}` (TextInput's shared `text`, AmountHero's `sizes`), looked up in the same file.
 */
function classes(tag: string, code: string): string {
  const names = [...tag.matchAll(/\$\{(\w+)/g)].map((m) => m[1]);
  const consts = names.map((n) => code.match(new RegExp(`const ${n}\\b[^=]*=([\\s\\S]*?);\\n`))?.[1] ?? "");
  return [tag, ...consts].join(" ");
}

/** Each `<input …/>` and `<textarea …/>` opening tag in the app's code, with the file it's in. */
function fields(): { file: string; tag: string }[] {
  return [...walk(path.join(SRC, "components")), ...walk(path.join(SRC, "app"))].flatMap((file) => {
    const code = readFileSync(file, "utf8");
    return [...code.matchAll(/<(input|textarea)\b/g)].map((m) => {
      const rest = code.slice(m.index);
      const end = rest.search(/\/>|>\s*<\/textarea>/);
      const tag = rest.slice(0, end === -1 ? 1500 : end);
      return { file: path.relative(SRC, file), tag: classes(tag, code) };
    });
  });
}

describe("no field makes iPhone zoom in (16 px text or more)", () => {
  it("reads the sizes from tokens.css: body and rows are 16 px, labels and captions are smaller", () => {
    expect(sizes.get("body")).toBe(16);
    expect(sizes.get("row")).toBe(16);
    expect(bigEnough).not.toContain("label");
    expect(bigEnough).not.toContain("caption");
  });

  it("finds the app's fields", () => {
    expect(fields().length).toBeGreaterThan(5);
  });

  it.each(fields().filter((f) => !NO_KEYBOARD.test(f.tag)))("$file sets 16 px text or more on its field", ({ tag }) => {
    expect(tag).toMatch(BIG_ENOUGH);
  });
});
