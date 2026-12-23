import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING } from "../session";
import { accountsFor, afterShot, dropAudit, openShot, resetLanguage, seedAudit, settle, type Audit, type Variant } from "./harness";
import { shots } from "./shots";

// WCAG AA on the real screens, in dark (and light, and Chinese): every piece of text on each reachable board's
// screen is measured against the surface it sits on (4.5:1, or 3:1 for large text), and every icon against
// its surface (3:1, R89). It also lists the colours on screen that aren't a token's value, so a colour set by
// hand that breaks dark shows up (Task 13).
//   E2E_AUDIT=contrast npx playwright test e2e/audit/contrast.spec.ts --trace off
//   E2E_AUDIT=contrast E2E_BOARDS=D1,B1 E2E_THEMES=dark ...    just those boards, just dark
// Writes contrast/<ID><suffix>.json with what it found. Disabled controls are exempt (WCAG 1.4.3).

const on = process.env.E2E_AUDIT === "contrast";
const stack = localStack();
const outDir = "contrast";
let admin: SupabaseClient;
let audit: Partial<Audit> = {};

const wanted = process.env.E2E_BOARDS?.split(",").map((b) => b.trim());
const reachable = shots.filter((s) => !s.needs && (!wanted || wanted.includes(s.board)));
// Dark in English and Chinese by default (Task 13); light too with E2E_THEMES=dark,dark-zh,light.
const themes = process.env.E2E_THEMES?.split(",") ?? ["dark", "dark-zh"];

const allVariants: Variant[] = [
  { suffix: "-dark", theme: "dark", locale: "en-GB" },
  { suffix: "", theme: "light", locale: "en-GB" },
  { suffix: "-dark-zh", theme: "dark", locale: "zh-TW" },
];
const variants = allVariants.filter((v) => themes.includes(v.suffix.slice(1) || "light"));

export type Finding = { kind: "text" | "icon"; text: string; ratio: number; need: number; fg: string; bg: string; path: string };
type Measured = { findings: Finding[]; faded: Finding[]; colours: string[]; tokens: string[] };

/** Runs in the page: measures every visible text and icon against its effective background. */
async function measure(page: Page): Promise<Measured> {
  return page.evaluate(() => {
    type RGBA = [number, number, number, number];
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const cache = new Map<string, RGBA | null>();
    /** Any CSS colour (rgb, color(srgb …), oklab, color-mix's result) as 0–255 channels and an alpha, read back from a canvas pixel. */
    const parse = (c: string): RGBA | null => {
      if (!c || c === "none" || c.startsWith("url(")) return null;
      if (cache.has(c)) return cache.get(c)!;
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = "rgba(0, 0, 0, 0)";
      probe.fillStyle = c;
      probe.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
      const out: RGBA | null = a === 0 ? null : [r, g, b, a / 255];
      cache.set(c, out);
      return out;
    };
    const over = (top: RGBA, under: RGBA): RGBA => {
      const a = top[3] + under[3] * (1 - top[3]);
      if (a === 0) return [0, 0, 0, 0];
      const ch = (i: number) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a;
      return [ch(0), ch(1), ch(2), a];
    };
    const lum = ([r, g, b]: RGBA) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a: RGBA, b: RGBA) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const toHex = ([r, g, b]: RGBA) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
    const pathOf = (el: Element) => {
      const parts: string[] = [];
      for (let e: Element | null = el; e && e !== document.body && parts.length < 4; e = e.parentElement) {
        parts.unshift(e.tagName.toLowerCase() + (e.getAttribute("data-slot") ? `[${e.getAttribute("data-slot")}]` : ""));
      }
      return parts.join(" > ");
    };
    const canvas = parse(getComputedStyle(document.body).backgroundColor) ?? [255, 255, 255, 1];
    /** The colour behind an element: its own and its ancestors' backgrounds, composited. null when a gradient or image is in the way. */
    const behind = (el: Element): RGBA | null => {
      const layers: RGBA[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== "none" && !cs.backgroundImage.startsWith("url(")) return null;
        const c = parse(cs.backgroundColor);
        if (c && c[3] > 0) {
          layers.push(c);
          if (c[3] >= 1) break;
        }
      }
      let out: RGBA = [...canvas] as RGBA;
      for (const l of layers.reverse()) out = over(l, out);
      return out;
    };
    const opacityOf = (el: Element) => {
      let o = 1;
      for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      return o;
    };
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility !== "visible") return false;
      if (el.closest("[hidden], [inert]")) return false;
      // A hidden copy kept by cacheComponents (AGENTS.md): display none somewhere above.
      return (el as HTMLElement).checkVisibility?.({ opacityProperty: false } as never) ?? true;
    };
    const disabled = (el: Element) => !!el.closest("[disabled], [aria-disabled='true']");
    const findings: Finding[] = [];
    const faded: Finding[] = [];
    const colours = new Set<string>();
    for (const el of document.body.querySelectorAll("*")) {
      if (!visible(el) || disabled(el)) continue;
      const cs = getComputedStyle(el);
      const tag = el.tagName.toLowerCase();
      for (const prop of ["color", "backgroundColor", "borderTopColor", "borderBottomColor"] as const) {
        if (prop.startsWith("border") && parseFloat(cs[prop === "borderTopColor" ? "borderTopWidth" : "borderBottomWidth"]) === 0) continue;
        const c = parse(cs[prop]);
        if (c && c[3] > 0) colours.add(c[3] >= 1 ? toHex(c) : `${toHex(c)}@${c[3].toFixed(2)}`);
      }
      const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim().length > 0);
      const isIcon = tag === "svg" && !el.closest("svg svg");
      if (!ownText && !isIcon && !(tag === "input" || tag === "textarea")) continue;
      const bg = behind(el);
      if (!bg) continue;
      const op = opacityOf(el);
      // A deliberate fade (B8: tap a category and the rest fade) is reported apart: what's faded is judged as it
      // would be shown, and listed for a look, but doesn't fail the run.
      const record = (f: Finding, unfaded: number, fade = op) => (fade < 1 && unfaded >= f.need ? faded : findings).push(f);
      if (isIcon) {
        // Lucide draws with stroke=currentColor; a filled mark uses fill. Read each shape, not the <svg>; a
        // chart's empty track (data-track) is the surface the marks sit on, not a mark. An icon passes when its
        // clearest shape does (a filled tab icon cuts its needle out in the tint); each mark of a chart must pass.
        const chart = !!el.closest("figure");
        const shapes = [...el.querySelectorAll("path, circle, rect, line, polyline, polygon, ellipse")].filter((x) => !x.closest("[data-track]"));
        const marks = shapes
          .map((shape) => {
            const sc = getComputedStyle(shape);
            const ink = parse(sc.stroke !== "none" ? sc.stroke : sc.fill);
            if (!ink) return null;
            const fg = over([ink[0], ink[1], ink[2], ink[3] * op * Number(sc.opacity)], bg);
            const plain = over([ink[0], ink[1], ink[2], ink[3]], bg);
            return { fg, r: ratio(fg, bg), plain: ratio(plain, bg), fade: op * Number(sc.opacity) };
          })
          .filter((x): x is { fg: RGBA; r: number; plain: number; fade: number } => x !== null)
          .sort((a, b) => a.r - b.r);
        if (!marks.length) continue;
        const judged = chart ? marks[0] : marks[marks.length - 1];
        if (judged.r < 3) {
          record({ kind: "icon", text: el.closest("[aria-label]")?.getAttribute("aria-label") ?? "", ratio: +judged.r.toFixed(2), need: 3, fg: toHex(judged.fg), bg: toHex(bg), path: pathOf(el) }, judged.plain, judged.fade);
        }
        continue;
      }
      const ink = parse(cs.color);
      if (!ink) continue;
      const fg = over([ink[0], ink[1], ink[2], ink[3] * op], bg);
      const size = parseFloat(cs.fontSize);
      const weight = Number(cs.fontWeight);
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      const r = ratio(fg, bg);
      const text = ownText ? (el.textContent ?? "").trim().slice(0, 60) : `${tag} ${(el as HTMLInputElement).placeholder ?? ""}`;
      if (r < need) record({ kind: "text", text, ratio: +r.toFixed(2), need, fg: toHex(fg), bg: toHex(bg), path: pathOf(el) }, ratio(over(ink, bg), bg));
    }
    // The theme's token values, to tell which colours on screen came from somewhere else.
    const root = getComputedStyle(document.documentElement);
    const tokens = new Set<string>();
    for (const sheet of document.styleSheets) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      const walk = (list: CSSRuleList) => {
        for (const rule of list) {
          if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) walk((rule as CSSGroupingRule).cssRules);
          const style = (rule as CSSStyleRule).style;
          if (!style) continue;
          for (const name of style) if (name.startsWith("--")) {
            const v = parse(root.getPropertyValue(name).trim());
            if (v) tokens.add(toHex(v));
          }
        }
      };
      walk(rules);
    }
    return { findings, faded, colours: [...colours].sort(), tokens: [...tokens].sort() };
  });
}

test.beforeAll(async () => {
  test.setTimeout(600_000);
  test.skip(!on, "Set E2E_AUDIT=contrast to measure contrast on every board's screen");
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  audit = await seedAudit(stack!, admin, accountsFor(reachable));
  mkdirSync(outDir, { recursive: true });
});

test.afterAll(async () => {
  await dropAudit(audit);
});

for (const s of reachable) {
  test(`${s.board}: text and icons pass WCAG AA`, async ({ page, baseURL }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(4_000);
    const failures: string[] = [];
    for (const v of variants) {
      try {
        const err = await openShot(page, baseURL!, audit as Audit, s, v);
        // Let toasts and sheets finish arriving (a toast springs in over 320 ms).
        await settle(page);
        const m = await measure(page);
        const offPalette = m.colours.filter((c) => !m.tokens.includes(c.split("@")[0]));
        writeFileSync(`${outDir}/${s.board}${v.suffix}.json`, JSON.stringify({ stepError: err, findings: m.findings, faded: m.faded, offPalette }, null, 2));
        for (const f of m.findings) failures.push(`${v.suffix || "light"} ${f.kind} "${f.text}" ${f.ratio}:1 (needs ${f.need}) ${f.fg} on ${f.bg} at ${f.path}`);
      } finally {
        await afterShot(audit as Audit, s);
      }
    }
    await resetLanguage(audit as Audit, s);
    expect(failures, failures.join("\n")).toEqual([]);
  });
}
