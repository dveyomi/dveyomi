import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { drawnBelow } from "./drawnBelow";

// The colour pairs the components actually draw, measured from the token values in both themes, on every
// `npm test` (Task 13, review 1). The dark audit (`npm run audit:contrast`) measures the real screens but needs
// the local stack; this catches a bad pair in CI: text on a fill set on the same element (4.5:1), a category's
// icon on its tint (3:1), and every chart and progress mark on the track or surface it sits on (3:1, WCAG 1.4.11).

const ROOT = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(ROOT, "src/design/tokens.css"), "utf8");

/** A theme block's colour tokens (--name → #RRGGBB): the block of `selector` that holds --bg. */
function block(selector: string): Map<string, string> {
  const bg = css.indexOf("--bg:", css.indexOf(`${selector} {`));
  const start = css.lastIndexOf(`${selector} {`, bg);
  if (start < 0 || bg < 0) throw new Error(`No ${selector} colour block in tokens.css`);
  const body = css.slice(start, css.indexOf("\n}", start));
  return new Map([...body.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [m[1], m[2].toUpperCase()]));
}
const themes = { light: block(":root"), dark: block(':root[data-theme="dark"]') };

const lum = (hex: string) => {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const ratio = (theme: Map<string, string>, fg: string, bg: string) => {
  const f = theme.get(fg);
  const b = theme.get(bg);
  if (!f || !b) throw new Error(`${!f ? fg : bg} is not a colour token`);
  return Math.round(contrast(f, b) * 100) / 100;
};

/** "theme fg on bg" for each pair a board draws below the bar (drawnBelow.ts). A listed pair that has since come up to the bar fails, so the list stays true. */
const below = new Map(drawnBelow.map((d) => [`${d.theme} ${d.fg} on ${d.bg}`, d.why]));

type Pair = { fg: string; bg: string; need: number; what: string };

/** Every class string's static text in a file: double-quoted strings and the outside of template literals. */
function classStrings(source: string): string[] {
  const quoted = [...source.matchAll(/"([^"\n]*)"/g)].map((m) => m[1]);
  const templates = [...source.matchAll(/`([^`]*)`/g)].map((m) => m[1].replace(/\$\{[^}]*\}/g, " ").replace(/"[^"]*"/g, " "));
  return [...quoted, ...templates];
}

function tsx(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return tsx(full);
    return name.endsWith(".tsx") && !name.includes(".test.") ? [full] : [];
  });
}

/** Text set on a fill in the same class string: the text sits on that fill. */
function textOnFill(): Pair[] {
  const pairs = new Map<string, Pair>();
  for (const file of [...tsx(path.join(ROOT, "src/components")), ...tsx(path.join(ROOT, "src/app"))]) {
    for (const s of classStrings(readFileSync(file, "utf8"))) {
      const words = s.split(/\s+/);
      const fills = words.filter((w) => /^bg-[a-z0-9-]+$/.test(w)).map((w) => `--${w.slice(3)}`).filter((t) => themes.light.has(t));
      const inks = words.filter((w) => /^text-[a-z0-9-]+$/.test(w)).map((w) => `--${w.slice(5)}`).filter((t) => themes.light.has(t));
      for (const bg of fills) for (const fg of inks) {
        const key = `${fg} on ${bg}`;
        if (!pairs.has(key)) pairs.set(key, { fg, bg, need: 4.5, what: `text in ${path.relative(ROOT, file)}` });
      }
    }
  }
  return [...pairs.values()];
}

const slots = [1, 2, 3, 4, 5, 6, 7, 8];

/** Marks and the track or surface they sit on, from the components that draw them. */
const marks: Pair[] = [
  // DS7 category pairs: the icon on its circle (IconCircle, categoryInk.ts).
  ...slots.map((n) => ({ fg: `--chart-${n}`, bg: `--cat-tint-${n}`, need: 3, what: `slot ${n}'s icon on its tint` })),
  // ProgressBar fills on the track: the default gradient's ends, needs and wants, fast, over, a category's colour.
  ...["--bar-from", "--bar-to", "--warning-fg", "--danger-fg", ...slots.map((n) => `--chart-${n}`)].map((fg) => ({ fg, bg: "--track", need: 3, what: "a progress fill on its track" })),
  { fg: "--accent-soft", bg: "--track", need: 3, what: "a two-tone bar's earlier share (data-before)" },
  { fg: "--text", bg: "--card", need: 3, what: "the needs-and-wants guide (data-guide)" },
  // Donut slices on the card.
  ...slots.map((n) => ({ fg: `--chart-${n}`, bg: "--card", need: 3, what: `slot ${n}'s donut slice` })),
  // Calendar day fills on the cell's track (CalendarDay).
  { fg: "--accent-soft", bg: "--border-line", need: 3, what: "a calendar day's fill" },
  // A trip's day bars on the card (TripDayChart): today's in brand, the others brand soft.
  { fg: "--accent", bg: "--card", need: 3, what: "a trip's highlighted day bar" },
  { fg: "--accent-banner-border", bg: "--card", need: 3, what: "a trip's day bar" },
];

describe.each(Object.entries(themes))("colour pairs the components draw (%s)", (name, theme) => {
  const check = (p: Pair) => {
    const r = ratio(theme, p.fg, p.bg);
    const key = `${name} ${p.fg} on ${p.bg}`;
    if (below.has(key)) expect(r, `${key} is listed as drawn below ${p.need}:1 but is ${r}:1: take it off the list`).toBeLessThan(p.need);
    else expect(r, `${key} (${p.what}) is ${r}:1, needs ${p.need}:1`).toBeGreaterThanOrEqual(p.need);
  };

  it("finds text set on fills in the components", () => {
    expect(textOnFill().length).toBeGreaterThan(10);
  });

  it.each(textOnFill().map((p) => [`${p.fg} on ${p.bg}`, p] as const))("text %s is at least 4.5:1", (_k, p) => check(p));

  it.each(marks.map((p) => [`${p.fg} on ${p.bg}`, p] as const))("mark %s is at least 3:1", (_k, p) => check(p));
});

describe("the pair check", () => {
  it("fails text-muted-2 on a category tint", () => {
    expect(ratio(themes.dark, "--muted-2", "--cat-tint-2")).toBeLessThan(4.5);
  });
  it("reads class strings from the static parts of a template, not its branches", () => {
    expect(classStrings('a = `px-4 text-label ${on ? "bg-text text-card" : "bg-card text-text"}`')).toEqual([
      "bg-text text-card",
      "bg-card text-text",
      "px-4 text-label  ",
    ]);
  });
});
