import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "..");
const TOKENS_FILE = path.join(SRC, "design", "tokens.css");
const GLOBALS_FILE = path.join(SRC, "app", "globals.css");
const SOURCE_EXT = /\.(tsx?|css|m?js)$/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : SOURCE_EXT.test(name) ? [full] : [];
  });
}

/** Every source file a screen or component lives in: src/app and src/components. */
const scanned = [...walk(path.join(SRC, "app")), ...walk(path.join(SRC, "components"))].filter(
  (f) => f !== TOKENS_FILE,
);
const read = (f: string) => readFileSync(f, "utf8");
const rel = (f: string) => path.relative(SRC, f);

const tokensCss = read(TOKENS_FILE);
const definedTokens = new Set([...tokensCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));

/** Theme variables globals.css defines inside `@theme` (Tailwind's own namespace). */
function themeBlock(css: string): string {
  const start = css.indexOf("@theme");
  if (start === -1) return "";
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(open + 1, i);
  }
  return "";
}

function offences(pattern: RegExp, files = scanned): string[] {
  return files.flatMap((f) =>
    read(f)
      .split("\n")
      .flatMap((line, i) => (pattern.test(line) ? [`${rel(f)}:${i + 1}: ${line.trim()}`] : [])),
  );
}

describe("design tokens", () => {
  it("defines the colour, type, spacing, radius and elevation tokens", () => {
    for (const name of [
      "--bg",
      "--card",
      "--card-raised",
      "--text",
      "--muted",
      "--accent",
      "--accent-ink",
      "--accent-fg",
      "--danger",
      "--danger-fg",
      "--warning-fg",
      "--positive-fg",
      "--warning",
      "--positive",
      "--border",
      "--text-display",
      "--text-title",
      "--text-body",
      "--text-caption",
      "--font-sans",
      ...Array.from({ length: 8 }, (_, i) => `--space-${i + 1}`),
      "--radius-sm",
      "--radius-md",
      "--radius-pill",
      "--shadow-sheet",
    ]) {
      expect(definedTokens, name).toContain(name);
    }
  });

  it("every --token referenced under src/app and src/components exists in tokens.css", () => {
    const themeNames = new Set(
      [...themeBlock(read(GLOBALS_FILE)).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]),
    );
    const missing = scanned.flatMap((f) =>
      [...read(f).matchAll(/var\(\s*(--[\w-]+)|\((--[\w-]+)\)/g)]
        .map((m) => m[1] ?? m[2])
        .filter((name) => !definedTokens.has(name) && !themeNames.has(name))
        .map((name) => `${rel(f)}: ${name}`),
    );
    expect(missing).toEqual([]);
  });

  it("maps every colour token into the Tailwind theme", () => {
    const theme = themeBlock(read(GLOBALS_FILE));
    const colours = [...tokensCss.matchAll(/(--[\w-]+)\s*:\s*#/g)].map((m) => m[1]);
    expect(colours.length).toBeGreaterThan(0);
    for (const token of colours) {
      expect(theme, token).toContain(`var(${token})`);
    }
  });
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The body of the first rule whose selector is exactly `selector`, searching from `from`. */
function ruleBody(css: string, selector: string, from = 0): string {
  const at = css.indexOf(`${selector} {`, from);
  if (at === -1) throw new Error(`no "${selector} {" block in tokens.css`);
  const open = css.indexOf("{", at);
  return css.slice(open + 1, css.indexOf("}", open));
}
/** Custom properties declared in a rule body, name to value. */
function declarations(body: string): Map<string, string> {
  return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const DARK = ':root[data-theme="dark"]';
const SYSTEM = ':root[data-theme="system"]';
/** The light (default) colours: the top-level `:root {` block that sets color-scheme. */
const lightBody =
  [...tokensCss.matchAll(/^:root \{/gm)]
    .map((m) => ruleBody(tokensCss, ":root", m.index))
    .find((body) => /color-scheme/.test(body)) ?? "";
const darkBody = ruleBody(tokensCss, DARK);
const mediaAt = tokensCss.indexOf("@media (prefers-color-scheme: dark)");
const systemDarkBody = mediaAt === -1 ? "" : ruleBody(tokensCss, SYSTEM, mediaAt);
const themes = { light: declarations(lightBody), dark: declarations(darkBody) };

function hex(theme: Map<string, string>, name: string): string {
  const value = theme.get(name);
  if (!value || !/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error(`${name} is not a 6-digit hex token`);
  return value;
}

const DESIGN_SYSTEM_FILE = path.resolve(SRC, "..", "docs", "design", "design-system.md");

/**
 * Every row of the "Tokens: light and dark" table in docs/design/design-system.md, as the value each
 * theme must hold. A row naming two tokens (`--bar-from` / `--bar-to`) lists two values left to right;
 * a row with an arrow (old -> new) holds the new one; where a token has two values for two uses
 * (`--accent-soft`: fills, then banner border) the first is the token and the second is noted in
 * decisions-for-david.md.
 */
function expectedTokens(): { light: Map<string, string>; dark: Map<string, string> } {
  const md = readFileSync(DESIGN_SYSTEM_FILE, "utf8");
  const rows = md
    .slice(md.indexOf("| Token | Use | Light | Dark |"))
    .split("\n")
    .slice(2)
    .filter((line) => line.startsWith("|"));
  const light = new Map<string, string>();
  const dark = new Map<string, string>();
  for (const row of rows) {
    const cells = row.split("|").slice(1, -1).map((c) => c.replace(/\*\*/g, "").trim());
    const names = [...cells[0].matchAll(/`(--[\w-]+)`/g)].map((m) => m[1]);
    for (const [cell, into] of [[cells[2], light], [cells[3], dark]] as const) {
      const values = cell.match(/#[0-9A-Fa-f]{6}|rgb\([^)]*\)/g) ?? [];
      names.forEach((name, i) => {
        const value = names.length > 1 ? values[i] : cell.includes("\u2192") ? values[values.length - 1] : values[0];
        if (!value) throw new Error(`no value for ${name} in "${cell}"`);
        into.set(name, value.startsWith("#") ? value.toUpperCase() : value);
      });
    }
  }
  return { light, dark };
}

describe("themes", () => {
  it("light is the default (:root) and declares color-scheme: light", () => {
    expect(lightBody).toMatch(/color-scheme:\s*light;/);
  });

  it('dark lives under [data-theme="dark"] with color-scheme: dark', () => {
    expect(darkBody).toMatch(/color-scheme:\s*dark;/);
  });

  it('[data-theme="system"] takes the dark values, unchanged, when the device prefers dark', () => {
    expect(mediaAt).toBeGreaterThan(-1);
    const normalise = (body: string) => body.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
    expect(normalise(systemDarkBody)).toBe(normalise(darkBody));
  });

  it('[data-theme="system"] declares both color schemes so native controls follow the device', () => {
    expect(ruleBody(tokensCss, SYSTEM)).toMatch(/color-scheme:\s*light dark;/);
  });

  it("both themes define the same colour and elevation tokens", () => {
    const light = [...themes.light.keys()].sort();
    expect(light.length).toBeGreaterThan(10);
    expect([...themes.dark.keys()].sort()).toEqual(light);
  });

  it("matches the 15 Dec light palette", () => {
    for (const [name, value] of expectedTokens().light) {
      expect(themes.light.get(name), `${name} (light)`).toBe(value);
    }
  });

  it("matches the 15 Dec dark palette", () => {
    for (const [name, value] of expectedTokens().dark) {
      expect(themes.dark.get(name), `${name} (dark)`).toBe(value);
    }
  });

  it("the token table in design-system.md is parsed in full (guards the parser)", () => {
    const { light, dark } = expectedTokens();
    expect(light.size).toBeGreaterThanOrEqual(28);
    expect([...light.keys()].sort()).toEqual([...dark.keys()].sort());
    expect(light.get("--accent-soft")).toBe("#B9C0F2");
    expect(light.get("--bar-to")).toBe("#8B7BEA");
    expect(dark.get("--accent-inverse")).toBe("#A9B4FF");
    expect(light.get("--toast-line")).toBe("rgb(169 180 255 / 0.75)");
    expect(dark.get("--scrim")).toBe("rgb(0 0 0 / 0.6)");
  });
});

describe.each(Object.entries(themes))("contrast (%s)", (_name, theme) => {
  const on = (fg: string, bg: string) => contrast(hex(theme, fg), hex(theme, bg));

  it.each(["--text", "--muted"])("%s is at least 4.5:1 on bg, card and card-raised", (fg) => {
    for (const surface of ["--bg", "--card", "--card-raised"]) {
      expect(on(fg, surface), surface).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(["--accent-fg", "--danger-fg", "--warning-fg", "--positive-fg"])(
    "%s (text and icons) is at least 4.5:1 on bg and card",
    (fg) => {
      for (const surface of ["--bg", "--card"]) {
        expect(on(fg, surface), surface).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it("--accent-ink is at least 4.5:1 on --accent", () => {
    expect(on("--accent-ink", "--accent")).toBeGreaterThanOrEqual(4.5);
  });

  it("--accent-ink (the danger button's text) is at least 4.5:1 on --danger", () => {
    expect(on("--accent-ink", "--danger")).toBeGreaterThanOrEqual(4.5);
  });

  // Inverse surfaces (Toast, tooltip) are --inverse; brand text there uses --accent-inverse.
  it("--accent-inverse is at least 4.5:1 on the inverse surface (--inverse)", () => {
    expect(on("--accent-inverse", "--inverse")).toBeGreaterThanOrEqual(4.5);
  });

  it("--inverse-soft (a toast's second line, E6y) is at least 4.5:1 on --inverse", () => {
    expect(on("--inverse-soft", "--inverse")).toBeGreaterThanOrEqual(4.5);
  });

  it("--accent-ink (white text on the toast) is at least 4.5:1 on --inverse", () => {
    expect(on("--accent-ink", "--inverse")).toBeGreaterThanOrEqual(4.5);
  });

  it("--muted-2 is at least 4.5:1 on --card", () => {
    expect(on("--muted-2", "--card")).toBeGreaterThanOrEqual(4.5);
  });

  it("--border-field is at least 3:1 on --card", () => {
    expect(on("--border-field", "--card")).toBeGreaterThanOrEqual(3);
  });

  it("--accent-fg is at least 4.5:1 on --card", () => {
    expect(on("--accent-fg", "--card")).toBeGreaterThanOrEqual(4.5);
  });

  it("--warning-fg is at least 4.5:1 on --warning-tint", () => {
    expect(on("--warning-fg", "--warning-tint")).toBeGreaterThanOrEqual(4.5);
  });

  // A tip's action is a brand text link on the tip's tint (DS2 "Action inside a tip").
  it.each(["--warning-tint", "--danger-tint", "--accent-tint"])("--accent-fg (a tip's action) is at least 4.5:1 on %s", (tint) => {
    expect(on("--accent-fg", tint)).toBeGreaterThanOrEqual(4.5);
  });

  it("--danger-fg (danger tip and chip) is at least 4.5:1 on --danger-tint", () => {
    expect(on("--danger-fg", "--danger-tint")).toBeGreaterThanOrEqual(4.5);
  });

  it("--danger-fg is at least 4.5:1 on --card", () => {
    expect(on("--danger-fg", "--card")).toBeGreaterThanOrEqual(4.5);
  });

  it("--positive-fg is at least 4.5:1 on --positive-tint", () => {
    expect(on("--positive-fg", "--positive-tint")).toBeGreaterThanOrEqual(4.5);
  });

  it("--bar-from is at least 3:1 on --track", () => {
    expect(on("--bar-from", "--track")).toBeGreaterThanOrEqual(3);
  });

  // The Trip tag's words sit on the sky tint (DS3 "Trip / At home tag").
  it("--sky-ink is at least 4.5:1 on --sky-tint", () => {
    expect(on("--sky-ink", "--sky-tint")).toBeGreaterThanOrEqual(4.5);
  });

  it("--accent-tint-ink (selected chips) is at least 4.5:1 on --accent-tint", () => {
    expect(on("--accent-tint-ink", "--accent-tint")).toBeGreaterThanOrEqual(4.5);
  });
});

/**
 * DS7 "Category pairs": each category keeps its hue, a deep tint for the circle and a light ink for the icon in
 * dark (Task 13). The app keys colours by series slot, so each slot takes the DS7 pair whose light ink is its
 * hue: 1 Transport, 2 Investment, 3 Health and fitness, 4 Shopping, 5 Eating out, 6 Grocery. Slots 7 and 8 have
 * no DS7 pair (new values, decisions-for-david.md, Task 13).
 */
describe("category pairs (DS7)", () => {
  const pairs: Record<number, { light: [ink: string | null, tint: string]; dark: [ink: string, tint: string] }> = {
    1: { light: ["#2F7FC0", "#E3EEF9"], dark: ["#6FB2EE", "#18304A"] },
    2: { light: ["#7A68E0", "#EEEBFC"], dark: ["#AFA2FF", "#2E2850"] },
    3: { light: ["#2F8A9B", "#E1F2F4"], dark: ["#5CC3D3", "#14363A"] },
    4: { light: ["#B0477A", "#F7E6EF"], dark: ["#E487B5", "#43202F"] },
    5: { light: ["#C98A12", "#FBF1DD"], dark: ["#F0B24A", "#3A2E15"] },
    6: { light: ["#3F8F4F", "#E6F2E8"], dark: ["#6CC47E", "#16352A"] },
  };
  it.each(Object.entries(pairs))("slot %s holds its DS7 pair in both themes", (slot, pair) => {
    expect(themes.light.get(`--cat-tint-${slot}`)).toBe(pair.light[1]);
    if (pair.light[0]) expect(themes.light.get(`--chart-${slot}`)).toBe(pair.light[0]);
    expect(themes.dark.get(`--cat-tint-${slot}`)).toBe(pair.dark[1]);
    expect(themes.dark.get(`--chart-${slot}`)).toBe(pair.dark[0]);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("dark: slot %s's icon is at least 3:1 on its tint, and its tint is set apart from the card", (slot) => {
    const d = (n: string) => hex(themes.dark, n);
    expect(contrast(d(`--chart-${slot}`), d(`--cat-tint-${slot}`))).toBeGreaterThanOrEqual(3);
    expect(contrast(d(`--cat-tint-${slot}`), d("--card"))).toBeGreaterThan(1.1);
  });

  // DS7 "Selected border": selected boxes, pills and days, a focused field, a ticked box and the picked radio.
  it("--accent-selected is #4A5BD9 in light and #7D89FF in dark, at least 3:1 on card and on accent-tint", () => {
    expect(themes.light.get("--accent-selected")).toBe("#4A5BD9");
    expect(themes.dark.get("--accent-selected")).toBe("#7D89FF");
    for (const t of [themes.light, themes.dark]) {
      expect(contrast(hex(t, "--accent-selected"), hex(t, "--card"))).toBeGreaterThanOrEqual(3);
      expect(contrast(hex(t, "--accent-selected"), hex(t, "--accent-tint"))).toBeGreaterThanOrEqual(3);
    }
  });

  // D4's colour swatches: the picked one's check sits on the series colour itself.
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("dark: --chart-ink (the picked swatch's check) is at least 3:1 on --chart-%s", (slot) => {
    expect(contrast(hex(themes.dark, "--chart-ink"), hex(themes.dark, `--chart-${slot}`))).toBeGreaterThanOrEqual(3);
  });

  // Light keeps the boards' inks; Eating out's amber (#C98A12) on its tint is 2.6:1 on the board too (logged, Task 13).
  it.each([1, 2, 3, 4, 6, 7, 8])("light: slot %s's icon is at least 3:1 on its tint", (slot) => {
    const l = (n: string) => hex(themes.light, n);
    expect(contrast(l(`--chart-${slot}`), l(`--cat-tint-${slot}`))).toBeGreaterThanOrEqual(3);
  });
});

/** Foreground utilities given a fill token; foregrounds use the -fg (or -ink) tokens instead. */
const FILL_AS_FOREGROUND =
  /(?<![\w-])(?:text|stroke|fill|outline|ring|decoration|caret|border)-(?:accent|danger|warning|positive)(?![\w-])/;

describe("no styling outside the design system", () => {
  it("scans the new design system folder, src/components/ds", () => {
    expect(scanned.filter((f) => f.includes(`${path.sep}components${path.sep}ds${path.sep}`)).length).toBeGreaterThan(10);
  });

  it("src/components/ds has no arbitrary Tailwind values at all", () => {
    const ds = scanned.filter((f) => f.includes(`${path.sep}components${path.sep}ds${path.sep}`) && !f.endsWith(".test.tsx"));
    expect(offences(/(?:^|[\s"'`])!?-?[a-z][\w:/.-]*-\[[^\]]+\]/, ds)).toEqual([]);
  });

  it("has no hex colour literals", () => {
    expect(offences(/(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/)).toEqual(
      [],
    );
  });

  // A grid with no phone-size columns sizes its one column to its widest content,
  // so one long expense name once pushed the Expenses screen 43px past the edge.
  it("every grid sets its phone-size columns (grid-cols-1 or explicit), so long text can't widen the page", () => {
    const found = scanned
      .filter((f) => f.endsWith(".tsx"))
      .flatMap((f) =>
        [...read(f).matchAll(/["`]([^"`]*)["`]/g)]
          .map((m) => m[1].split(/\s+/))
          .filter((t) => t.includes("grid") && !t.some((c) => c.startsWith("grid-cols-") || c.startsWith("grid-rows-")))
          .map((t) => `${f}: ${t.join(" ")}`),
      );
    expect(found).toEqual([]);
  });

  it("takes every icon from the one set: lucide-react is imported only by Icon.tsx", () => {
    const found = scanned.filter((f) => f.endsWith(".tsx") && !f.endsWith("ds/Icon.tsx") && /from "lucide-react"/.test(read(f)));
    expect(found).toEqual([]);
  });

  it("sets a card's amount only through ds Money size=\"card\" (never copies its classes, R83)", () => {
    const found = scanned.filter(
      (f) => f.endsWith(".tsx") && !f.includes(`${path.sep}ds${path.sep}`) && !/\.test\.tsx$/.test(f) && /\btext-amount-card\b/.test(read(f)),
    );
    expect(found.map(rel)).toEqual([]);
  });

  it("has no rgb/hsl/oklch colour functions", () => {
    expect(offences(/\b(?:rgba?|hsla?|oklch|oklab)\(/)).toEqual([]);
  });

  it("has no arbitrary pixel Tailwind values", () => {
    expect(offences(/\[[^\]\s]*\d(?:\.\d+)?px[^\]\s]*\]/)).toEqual([]);
  });

  it("has no pixel literals in CSS outside tokens.css", () => {
    const css = scanned.filter((f) => f.endsWith(".css"));
    expect(offences(/\b\d+(?:\.\d+)?px\b/, css)).toEqual([]);
  });

  it("has no inline style colours or pixel sizes", () => {
    const found = scanned.flatMap((f) =>
      [...read(f).matchAll(/style=\{\{([\s\S]*?)\}\}/g)]
        .filter((m) =>
          /\d(?:\.\d+)?px|colou?r|background|fill|stroke|border|shadow|rgb|hsl|#/i.test(m[1]),
        )
        .map((m) => `${rel(f)}: style={{${m[1].trim()}}}`),
    );
    expect(found).toEqual([]);
  });

  it("never uses a fill colour (accent, danger, warning, positive) for text, icons, strokes or outlines", () => {
    expect(offences(FILL_AS_FOREGROUND)).toEqual([]);
  });

  it("the scan itself catches offences (guards the regexes)", () => {
    expect(FILL_AS_FOREGROUND.test('className="text-accent"')).toBe(true);
    expect(FILL_AS_FOREGROUND.test("stroke-danger")).toBe(true);
    expect(FILL_AS_FOREGROUND.test("focus-visible:outline-accent")).toBe(true);
    expect(FILL_AS_FOREGROUND.test("text-accent-fg text-accent-ink bg-accent")).toBe(false);
    const hex = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/;
    expect(hex.test('className="text-[#C6F432]"')).toBe(true);
    expect(hex.test('href="#budget"')).toBe(false);
    const px = /\[[^\]\s]*\d(?:\.\d+)?px[^\]\s]*\]/;
    expect(px.test("w-[13px]")).toBe(true);
    expect(px.test("-mt-[20px]")).toBe(true);
    expect(px.test("max-h-[85dvh]")).toBe(false);
  });
});

describe("inverse surfaces", () => {
  // --accent-inverse is brand text for the dark --inverse surface. On bg-text (near-white in dark)
  // it is about 2.3:1, so a file that uses it must put it on bg-inverse, not bg-text.
  it("no file pairs bg-text with text-accent-inverse or border-accent-inverse", () => {
    const found = scanned
      .filter((f) => f.endsWith(".tsx") && /(?<![\w-])bg-text(?![\w/-])/.test(read(f)) && /(?:text|border)-accent-inverse/.test(read(f)))
      .map(rel);
    expect(found).toEqual([]);
  });

  it("the guard itself matches the offending classes", () => {
    expect(/(?<![\w-])bg-text(?![\w/-])/.test('className="bg-text text-card"')).toBe(true);
    expect(/(?<![\w-])bg-text(?![\w/-])/.test('className="bg-text/40"')).toBe(false);
    expect(/(?<![\w-])bg-text(?![\w/-])/.test('className="bg-inverse text-accent-ink"')).toBe(false);
  });
});

describe("focus rings", () => {
  // Tailwind v4's `outline-none` (also inside shared classes such as
  // buttonClasses) sets --tw-outline-style to none, and `focus-visible:outline-2`
  // only sets the width, so a ring shows only if the focused state sets the
  // style too. Required everywhere, wherever outline-none might come from.
  it("every focus outline width comes with its outline style, in the same state", () => {
    const lines = offences(/(focus-visible|focus-within|has-focus-visible):outline-\d/).filter((line) =>
      [...line.matchAll(/(?<![\w-])((?:has-)?focus-(?:visible|within)):outline-\d+\b/g)].some(
        ([, state]) => !line.includes(`${state}:outline-solid`),
      ),
    );
    expect(lines).toEqual([]);
  });
});

describe("type sizes for phone and desktop", () => {
  const px = (block: string, name: string) => Number(new RegExp(`--text-${name}:\\s*(\\d+)px`).exec(block)?.[1]);
  const phone = tokensCss.slice(tokensCss.indexOf(":root {"), tokensCss.indexOf("}", tokensCss.indexOf(":root {")));
  const wideStart = tokensCss.indexOf("@media (min-width: 768px)");
  const wide = wideStart === -1 ? "" : tokensCss.slice(wideStart, tokensCss.indexOf("}\n}", wideStart));

  it("headings and big amounts are larger from 768px wide, under the same names", () => {
    for (const name of ["title", "heading", "total", "display", "hero", "hero-cents"]) {
      expect(px(wide, name), `--text-${name} on desktop`).toBeGreaterThan(px(phone, name));
    }
  });

  it("body, row and small text stay the same size, so phones and desktops read alike", () => {
    for (const name of ["body", "row", "label", "caption", "micro", "nano"]) expect(Number.isNaN(px(wide, name)), `--text-${name}`).toBe(true);
  });
});

describe("size, radius and type tokens (15 Dec)", () => {
  const SIZES: Record<string, number> = {
    button: 52, "button-card": 48, "icon-button": 44, fab: 64, segment: 44, "segment-card": 40,
    pill: 40, chip: 24, "chip-tap": 28, picker: 52, input: 44, "menu-row": 44, "sheet-action": 64, row: 64, "row-tall": 72,
    "icon-circle": 40, "icon-circle-lg": 48, "icon-circle-sm": 28, bar: 8, "bar-row": 6, "bar-cal": 3,
  };
  const globals = read(GLOBALS_FILE);

  it.each(Object.entries(SIZES))("defines --size-%s as %ipx and maps it as Tailwind spacing", (name, px) => {
    expect(tokensCss).toMatch(new RegExp(`--size-${name}:\\s*${px}px;`));
    expect(themeBlock(globals)).toContain(`--spacing-${name}: var(--size-${name});`);
  });

  it("defines the cell radius and the card amount size, and maps them", () => {
    expect(tokensCss).toMatch(/--radius-cell:\s*10px;/);
    expect(tokensCss).toMatch(/--text-amount-card:\s*34px;/);
    expect(themeBlock(globals)).toContain("--radius-cell: var(--radius-cell);");
    expect(themeBlock(globals)).toContain("--text-amount-card: var(--text-amount-card);");
  });
});

describe("tab motion (R80, MX7)", () => {
  const globals = read(GLOBALS_FILE);
  const utility = (name: string) => {
    const start = globals.indexOf(`@utility ${name} {`);
    return start === -1 ? "" : globals.slice(start, globals.indexOf("\n}", start));
  };

  it("keeps the timings in tokens: slide 0.28 s ease-out, pop 0.32 s to 115%, press to 96%", () => {
    expect(tokensCss).toMatch(/--motion-tab-slide:\s*280ms;/);
    expect(tokensCss).toMatch(/--motion-tab-pop:\s*320ms;/);
    expect(tokensCss).toMatch(/--ease-tab-slide:\s*cubic-bezier\(/);
    expect(tokensCss).toMatch(/--scale-tab-press:\s*0\.96;/);
    expect(themeBlock(globals)).toMatch(/--animate-tab-pop:\s*tab-pop var\(--motion-tab-pop\)/);
    expect(globals).toMatch(/@keyframes tab-pop\s*{[^}]*}[^}]*scale\(1\.15\)/);
  });

  it("MX7 C: the pop starts 60 ms after the tap, and the icon shrinks to 85% while the tab is pressed", () => {
    expect(tokensCss).toMatch(/--delay-tab-pop:\s*60ms;/);
    expect(tokensCss).toMatch(/--scale-tab-icon-press:\s*0\.85;/);
    expect(themeBlock(globals)).toMatch(/--animate-tab-pop:\s*tab-pop var\(--motion-tab-pop\) var\(--ease-tab-pop\) var\(--delay-tab-pop\) both;/);
    const press = utility("tab-press");
    expect(press).toMatch(/&:active \[data-tab-icon\]\s*{[^}]*scale\(var\(--scale-tab-icon-press\)\)/);
  });

  it.each(["tab-slide", "tab-press"])("%s uses the tokens and does nothing with reduced motion", (name) => {
    const block = utility(name);
    expect(block).toMatch(/var\(--motion-tab-|var\(--scale-tab-press\)/);
    expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{[^}]*(transition|transform): none/);
  });
});

describe("+ button motion (R142, X-FAB-A)", () => {
  const globals = read(GLOBALS_FILE);
  const utility = (name: string) => {
    const start = globals.indexOf(`@utility ${name} {`);
    return start === -1 ? "" : globals.slice(start, globals.indexOf("\n}", start));
  };

  it("keeps the timings in tokens: × turns 0.34 s, actions spring 0.38 s 40 ms apart, everything closes in 0.16 s", () => {
    expect(tokensCss).toMatch(/--motion-fab-turn:\s*340ms;/);
    expect(tokensCss).toMatch(/--motion-fab-item-in:\s*380ms;/);
    expect(tokensCss).toMatch(/--stagger-fab-item:\s*40ms;/);
    expect(tokensCss).toMatch(/--motion-fab-out:\s*160ms;/);
    expect(tokensCss).toMatch(/--motion-fab-scrim-in:\s*220ms;/);
    expect(tokensCss).toMatch(/--ease-fab-spring:\s*cubic-bezier\(0\.34, 1\.56, 0\.64, 1\);/);
    expect(tokensCss).toMatch(/--scale-fab-press:\s*0\.92;/);
  });

  it("maps the animations, the spring only on the way in", () => {
    const theme = themeBlock(globals);
    expect(theme).toMatch(/--animate-fab-turn-in:\s*fab-turn var\(--motion-fab-turn\) var\(--ease-fab-spring\) both;/);
    expect(theme).toMatch(/--animate-fab-turn-out:\s*fab-turn var\(--motion-fab-out\) ease-in reverse both;/);
    expect(theme).toMatch(/--animate-fab-item-in:\s*fab-item var\(--motion-fab-item-in\) var\(--ease-fab-spring\) both;/);
    expect(theme).toMatch(/--animate-fab-item-out:\s*fab-item var\(--motion-fab-out\) ease-in reverse both;/);
    expect(theme).toMatch(/--animate-fab-scrim-in:\s*fade var\(--motion-fab-scrim-in\) ease-out both;/);
    expect(theme).toMatch(/--animate-fab-scrim-out:\s*fade var\(--motion-fab-out\) ease-in reverse both;/);
    expect(globals).toMatch(/@keyframes fab-turn\s*{\s*from\s*{\s*transform: rotate\(-45deg\);/);
    expect(globals).toMatch(/@keyframes fab-item\s*{\s*from\s*{[^}]*translateY\(var\(--offset-fab-item\)\) scale\(var\(--scale-fab-item\)\)/);
  });

  it("fab-press uses the tokens and does nothing with reduced motion", () => {
    const block = utility("fab-press");
    expect(block).toMatch(/scale\(var\(--scale-fab-press\)\)/);
    expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{[^}]*transition: none/);
  });
});

describe("sheets, switches, pressing and menus (R143 to R146, Motion board 27 Dec)", () => {
  const globals = read(GLOBALS_FILE);
  const theme = themeBlock(globals);
  const utility = (name: string) => {
    const start = globals.indexOf(`@utility ${name} {`);
    return start === -1 ? "" : globals.slice(start, globals.indexOf("\n}", start));
  };

  it("a sheet springs up in 0.32 s with the toast's spring and slides down in 0.2 s with none", () => {
    expect(tokensCss).toMatch(/--motion-sheet-in:\s*320ms;/);
    expect(tokensCss).toMatch(/--motion-sheet-out:\s*200ms;/);
    expect(theme).toMatch(/--animate-sheet-in:\s*sheet var\(--motion-sheet-in\) var\(--ease-toast-in\) backwards;/);
    expect(theme).toMatch(/--animate-sheet-out:\s*sheet var\(--motion-sheet-out\) ease-in reverse both;/);
    expect(theme).toMatch(/--animate-sheet-scrim-in:\s*fade var\(--motion-sheet-in\) ease-out backwards;/);
    expect(theme).toMatch(/--animate-sheet-scrim-out:\s*fade var\(--motion-sheet-out\) ease-in reverse both;/);
    expect(globals).toMatch(/@keyframes sheet\s*{\s*from\s*{\s*transform: translateY\(100%\);/);
  });

  it("the switch's pill slides in 0.22 s, the menu grows from 92% in 0.16 s and goes in 0.11 s", () => {
    expect(tokensCss).toMatch(/--motion-pill-slide:\s*220ms;/);
    expect(theme).toMatch(/--animate-pill-slide:\s*pill-slide var\(--motion-pill-slide\) var\(--ease-tab-slide\) backwards;/);
    expect(tokensCss).toMatch(/--motion-menu-in:\s*160ms;/);
    expect(tokensCss).toMatch(/--motion-menu-out:\s*110ms;/);
    expect(tokensCss).toMatch(/--scale-menu:\s*0\.92;/);
    expect(theme).toMatch(/--animate-menu-in:\s*menu var\(--motion-menu-in\) var\(--ease-tab-slide\) backwards;/);
    expect(theme).toMatch(/--animate-menu-out:\s*menu var\(--motion-menu-out\) ease-in reverse both;/);
  });

  it("a press shrinks to 97% in 0.08 s and back in 0.15 s, not when disabled, and not with reduced motion", () => {
    expect(tokensCss).toMatch(/--scale-press:\s*0\.97;/);
    expect(tokensCss).toMatch(/--motion-press-in:\s*80ms;/);
    expect(tokensCss).toMatch(/--motion-press-out:\s*150ms;/);
    const block = utility("press");
    expect(block).toMatch(/&:active:not\(:disabled, \[aria-disabled="true"\]\)\s*{[^}]*scale\(var\(--scale-press\)\)/);
    expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{[^}]*transition: none/);
  });

  it("press-fill turns the row the raised grey", () => {
    expect(utility("press-fill")).toMatch(/&:active:not\(:disabled, \[aria-disabled="true"\]\)\s*{[^}]*background-color: var\(--card-raised\)/);
  });

  it("press-row puts a rounded grey behind the words, 8 past them on both sides", () => {
    const behind = /&:active:not\(:disabled, \[aria-disabled="true"\]\)::before\s*{([^}]*)}/.exec(utility("press-row"))?.[1] ?? "";
    expect(behind).toMatch(/background-color: var\(--card-raised\)/);
    expect(behind).toMatch(/inset: 0 calc\(var\(--space-2\) \* -1\)/);
    expect(behind).toMatch(/border-radius: var\(--radius-field\)/);
    expect(behind).toMatch(/z-index: -1/);
  });

  it("the white under a sheet is painted over the sheet's shadow, not under it", () => {
    expect(utility("sheet-shadow")).toMatch(/box-shadow: 0 calc\(var\(--space-8\) \* 2\) 0 var\(--card\), var\(--shadow-sheet\);/);
  });
});

// Task 14: the old component set is gone and stays gone. Every screen is built from src/components/ds.
describe("the old component set (src/components/ui)", () => {
  const ROOT = path.resolve(SRC, "..");
  const UI_DIR = path.join(SRC, "components", "ui");
  // This file is left out: its guard test below holds sample imports on purpose.
  const code = [...walk(SRC), ...walk(path.join(ROOT, "e2e"))].filter((f) => /\.(tsx?|m?js)$/.test(f) && f !== path.join(SRC, "design", "tokens.test.ts"));

  /** Where an import specifier points, for the alias (@/ is src) and relative paths. */
  function target(spec: string, from: string): string | null {
    if (spec.startsWith("@/")) return path.join(SRC, spec.slice(2));
    if (spec.startsWith(".")) return path.resolve(path.dirname(from), spec);
    return null;
  }
  const IMPORT = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|vi\.mock\s*\(\s*|^\s*import\s+)["']([^"']+)["']/gm;
  const pointsAtUi = (f: string) =>
    [...read(f).matchAll(IMPORT)].some((m) => {
      const t = target(m[1], f);
      return t !== null && (t === UI_DIR || t.startsWith(UI_DIR + path.sep));
    });

  it("nothing imports src/components/ui", () => {
    expect(code.filter((f) => !f.startsWith(UI_DIR + path.sep) && pointsAtUi(f)).map(rel)).toEqual([]);
  });

  it("the folder itself is deleted", () => {
    expect(walk(path.join(SRC, "components")).filter((f) => f.startsWith(UI_DIR + path.sep)).map(rel)).toEqual([]);
  });

  it("the guard catches the alias and relative imports (guards the regex)", () => {
    const fake = path.join(SRC, "components", "ds", "X.tsx");
    const hits = ['import { A } from "@/components/ui";', 'import { B } from "../ui/Button";', 'const c = await import("@/components/ui/Card");']
      .map((line) => [...line.matchAll(IMPORT)].map((m) => target(m[1], fake)))
      .flat()
      .filter((t) => t !== null && (t === UI_DIR || t.startsWith(UI_DIR + path.sep)));
    expect(hits).toHaveLength(3);
  });
});

// Task 14 deleted tokens nothing used any more: --border-strong (replaced by --border-field), the + button's
// old gradient (--fab-from, --fab-via, --fab-to; the + takes --bar-from → --bar-to) and --text-stat.
describe("deleted tokens stay deleted", () => {
  it.each(["--border-strong", "--fab-from", "--fab-via", "--fab-to", "--text-stat"])("%s is gone from tokens.css and globals.css", (name) => {
    expect(tokensCss).not.toContain(`${name}:`);
    expect(read(GLOBALS_FILE)).not.toMatch(new RegExp(`${name.replace("--", "--(?:color-)?")}\\b`));
  });
});

describe("what changed after you add an expense (R147 to R149, Motion board 27 Dec)", () => {
  const globals = read(GLOBALS_FILE);
  const theme = themeBlock(globals);

  it("a bar slides from its old length in 0.4 s, with no bounce", () => {
    expect(tokensCss).toMatch(/--motion-bar-move:\s*400ms;/);
    expect(tokensCss).toMatch(/--ease-bar-move:\s*cubic-bezier\(0\.2, 0\.8, 0\.2, 1\);/);
    expect(theme).toMatch(/--animate-bar-move:\s*bar-move var\(--motion-bar-move\) var\(--ease-bar-move\) backwards;/);
    expect(globals).toMatch(/@keyframes bar-move\s*{\s*from\s*{\s*width: var\(--bar-move-from\);/);
  });

  it("the new row's tint holds, then fades, 1.6 s in all", () => {
    expect(tokensCss).toMatch(/--motion-row-added:\s*1600ms;/);
    expect(globals).toMatch(/animation: row-added var\(--motion-row-added\) ease-out both;/);
    // Paused, tinted, until the row is on screen.
    expect(globals).toMatch(/&:not\(\[data-seen\]\)::before\s*{\s*animation-play-state: paused;/);
    expect(globals).toMatch(/@keyframes row-added\s*{\s*0%,\s*45%\s*{\s*background-color: var\(--accent-tint\);/);
  });

  it("a big amount fades over in 0.18 s", () => {
    expect(tokensCss).toMatch(/--motion-amount-fade:\s*180ms;/);
    expect(theme).toMatch(/--animate-amount-in:\s*fade var\(--motion-amount-fade\) ease-out backwards;/);
    expect(theme).toMatch(/--animate-amount-out:\s*fade var\(--motion-amount-fade\) ease-out reverse both;/);
  });
});

describe("opening a screen and going back (R150, Motion board 27 Dec)", () => {
  const globals = read(GLOBALS_FILE);

  it("slides in from the right in 0.3 s as the old one moves 30% left, and back again", () => {
    expect(tokensCss).toMatch(/--motion-screen:\s*300ms;/);
    expect(globals).toMatch(/@keyframes screen-right\s*{\s*from\s*{\s*transform: translateX\(100%\);/);
    expect(globals).toMatch(/@keyframes screen-aside\s*{\s*from\s*{\s*transform: translateX\(-30%\);/);
  });

  it("never swallows a tap while it slides", () => {
    expect(globals).toMatch(/::view-transition\s*{\s*pointer-events: none;/);
  });
});

/**
 * A bar split into two parts of one whole (How you paid). The two parts must read as two colours: at least 15
 * apart in OKLab (×100), the dataviz floor for full colour vision, and the first part at least 3:1 on the card.
 * The old cash colour, #8B7BEA beside #4A5BD9, was 12.9 apart (26 Dec).
 */
describe("split pair (two parts of one whole)", () => {
  const oklab = (h: string): [number, number, number] => {
    const lin = [1, 3, 5].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const [r, g, b] = lin;
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const apart = (a: string, b: string) => Math.hypot(...oklab(a).map((v, i) => (v - oklab(b)[i]) * 100));

  it.each(["light", "dark"] as const)("%s: the two parts are at least 15 apart, and the first is 3:1 on the card", (name) => {
    const t = themes[name];
    expect(apart(hex(t, "--split-1"), hex(t, "--split-2"))).toBeGreaterThanOrEqual(15);
    expect(contrast(hex(t, "--split-1"), hex(t, "--card"))).toBeGreaterThanOrEqual(3);
  });
});

describe("one name, one meaning", () => {
  // 27 Dec: --bar-from was both the slide's starting width (shared block) and the bar's starting colour
  // (each theme), so a bar that slid to a new amount drew blank.
  const css = readFileSync(TOKENS_FILE, "utf8");
  const block = (start: string) => css.slice(css.indexOf(start), css.indexOf("\n}", css.indexOf(start)));
  const names = (text: string) => new Set([...text.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]));

  it("no setting shared by both themes has the name of a colour", () => {
    const shared = names(block("/* Shared by both themes */"));
    const light = names(block("/* Light (default) */"));
    expect(shared.size).toBeGreaterThan(50);
    expect(light.size).toBeGreaterThan(50);
    expect([...shared].filter((n) => light.has(n))).toEqual([]);
  });
});

