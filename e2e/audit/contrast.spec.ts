import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING } from "../session";
import { accountsFor, afterShot, dropAudit, openShot, resetLanguage, seedAudit, settle, type Audit, type Variant } from "./harness";
import { drawnBelow } from "../../src/design/drawnBelow";
import { shots } from "./shots";

// WCAG AA on the real screens, in dark (and light, and Chinese), on each reachable board's screen in the state its
// steps reach (a step that stops short fails, unless it is in stepSkips):
//   - every piece of text against the surface it sits on: 4.5:1, or 3:1 for large text;
//   - every icon (its largest shape) and each slice of a chart (SVG), every HTML chart and progress mark ([data-bar],
//     [data-fill], [data-guide], [data-before], [data-elapsed]) against its track or surface: 3:1 (R89, WCAG 1.4.11);
//   - a switch's track (off and on) against the row: 3:1;
//   - the edge of a text field (the input, or its wrapper marked [data-edge]), an empty checkbox or radio ring
//     against the surface around it: 3:1. Picker rows, pills and choice boxes are named by their words and their
//     edges aren't measured ("Borders by need").
// A pair a board draws below the bar (src/design/drawnBelow.ts), on the component named by its data-drawn, is listed as "drawn"; a fade marked [data-faded]
// (B8) as "faded". Neither fails. Disabled controls are exempt (WCAG 1.4.3). It also lists the colours on screen
// that aren't a token's value, so a colour set by hand that breaks dark shows up (Task 13).
// It needs the local stack and a running server, and takes about 15 minutes: run it before a pull request that
// touches colours, components or screens (it is not in CI).
//   E2E_BASE_URL=http://127.0.0.1:3000 npm run audit:contrast
//   E2E_BOARDS=D1,B1 E2E_THEMES=dark npm run audit:contrast    just those boards, just dark
// Writes contrast/<ID><suffix>.json with what it found.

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

/**
 * Shots whose steps may stop short in a variant, with why (key: board + suffix, e.g. "PK1-dark-zh"). Any other
 * step error fails the run: a shot that didn't reach its state was measured on the wrong screen (review 1).
 */
export const stepSkips: Record<string, string> = {};

/** `drawn`: the data-drawn of the component that drew a mark or icon, matched against src/design/drawnBelow.ts. */
export type Finding = { kind: "text" | "icon" | "mark" | "border"; text: string; ratio: number; need: number; fg: string; bg: string; path: string; drawn?: string };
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
    /** A background's colours: its colour, or each stop of a gradient (a mark must clear 3:1 all along). */
    const fills = (cs: CSSStyleDeclaration): RGBA[] => {
      if (cs.backgroundImage !== "none" && !cs.backgroundImage.startsWith("url(")) {
        const stops = cs.backgroundImage.match(/(?:rgba?|color|oklab|oklch|lab|lch|hsla?)\([^()]*(?:\([^()]*\)[^()]*)*\)|#[0-9a-fA-F]{3,8}/g) ?? [];
        return stops.map(parse).filter((c): c is RGBA => c !== null);
      }
      const c = parse(cs.backgroundColor);
      return c ? [c] : [];
    };
    const area = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width * r.height;
    };
    const controls = "button, input, textarea, select, [role='radio'], [role='checkbox'], [role='switch'], [role='option'], [role='tab']";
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
      const label = () => (el.closest("[aria-label]")?.getAttribute("aria-label") ?? (el.textContent ?? "").trim()).slice(0, 60);
      const drawnBy = (e: Element) => e.closest("[data-drawn]")?.getAttribute("data-drawn") ?? undefined;
      // A chart or progress mark drawn in HTML (a bar, a fill, the guide, the today marker, what came before)
      // against the track or surface it sits on: 3:1 (WCAG 1.4.11). A [data-bar] that holds a [data-fill] is the
      // track, not a mark. The guide and the today marker cross a progress bar, so they're measured against its
      // track as well as the surface around it.
      if (el.matches("[data-bar], [data-fill], [data-guide], [data-before], [data-elapsed]") && !el.querySelector("[data-fill]")) {
        const surfaces = [el.parentElement ? behind(el.parentElement) : null];
        const across = el.matches("[data-guide], [data-elapsed]") ? el.parentElement?.querySelector("[data-progress]") : null;
        if (across) surfaces.push(behind(across));
        const own = fills(cs);
        const op = opacityOf(el);
        for (const under of surfaces) {
          if (!under || !own.length) continue;
          const worst = own
            .map((c) => over([c[0], c[1], c[2], c[3] * op], under))
            .map((fg) => ({ fg, r: ratio(fg, under) }))
            .sort((a, b) => a.r - b.r)[0];
          const plain = Math.min(...own.map((c) => ratio(over(c, under), under)));
          if (worst.r < 3) {
            const f: Finding = { kind: "mark", text: label(), ratio: +worst.r.toFixed(2), need: 3, fg: toHex(worst.fg), bg: toHex(under), path: pathOf(el), drawn: drawnBy(el) };
            (op < 1 && plain >= 3 && el.closest("[data-faded]") ? faded : findings).push(f);
          }
        }
        continue;
      }
      // A control's edge against the surface around it: 3:1 where the edge is what shows the control (a text
      // field; an empty checkbox, radio ring or switch). A pill or choice box is named by its words, so its edge
      // may be softer ("Borders by need", design-system-rules.md). An edge needn't pass when the control's own
      // fill stands out. Disabled controls are exempt.
      // A switch's track is a fill, not an edge: off and on, it stands out from the row at 3:1.
      if (el.matches("[role='switch']") && el.parentElement) {
        const around = behind(el.parentElement);
        const track = parse(cs.backgroundColor);
        if (around && track) {
          const fg = over(track, around);
          const r = ratio(fg, around);
          if (r < 3) findings.push({ kind: "mark", text: label(), ratio: +r.toFixed(2), need: 3, fg: toHex(fg), bg: toHex(around), path: pathOf(el) });
        }
      }
      // A field whose border is on a wrapper (SearchField, RowInput, TextInput tall and leading) marks it data-edge.
      const edgeOnly =
        el.matches("input, textarea, select, [data-edge]") ||
        (!(el.textContent ?? "").trim() && !!el.closest(`label, ${controls}`) && el.getBoundingClientRect().width <= 56);
      if (edgeOnly && parseFloat(cs.borderTopWidth) > 0 && el.parentElement) {
        const edge = parse(cs.borderTopColor);
        const around = behind(el.parentElement);
        const fill = behind(el);
        if (edge && edge[3] > 0 && around && fill && ratio(fill, around) < 3) {
          const fg = over(edge, fill);
          const r = Math.max(ratio(fg, around), ratio(fg, fill));
          if (r < 3) findings.push({ kind: "border", text: label(), ratio: +r.toFixed(2), need: 3, fg: toHex(fg), bg: toHex(around), path: pathOf(el) });
        }
      }
      const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim().length > 0);
      const isIcon = tag === "svg" && !el.closest("svg svg");
      if (!ownText && !isIcon && !(tag === "input" || tag === "textarea")) continue;
      const bg = behind(el);
      if (!bg) continue;
      const op = opacityOf(el);
      // A deliberate fade, marked [data-faded] (B8: tap a category and the rest fade), is reported apart: what's
      // faded is judged as it would be shown, and listed for a look, but doesn't fail the run. Any other dimmed
      // text or icon is judged as shown.
      const marked = !!el.closest("[data-faded]");
      const record = (f: Finding, unfaded: number, fade = op) => (marked && fade < 1 && unfaded >= f.need ? faded : findings).push(f);
      if (isIcon) {
        // Lucide draws with stroke=currentColor; a filled mark uses fill. Read each shape, not the <svg>; a
        // chart's empty track (data-track) is the surface the marks sit on, not a mark. An icon is judged by its
        // largest shape (its main stroke or body, not a small dot); each mark of a chart must pass.
        const chart = !!el.closest("figure");
        const shapes = [...el.querySelectorAll("path, circle, rect, line, polyline, polygon, ellipse")].filter((x) => !x.closest("[data-track]"));
        const marks = shapes
          .map((shape) => {
            const sc = getComputedStyle(shape);
            const ink = parse(sc.stroke !== "none" ? sc.stroke : sc.fill);
            if (!ink) return null;
            const fg = over([ink[0], ink[1], ink[2], ink[3] * op * Number(sc.opacity)], bg);
            const plain = over([ink[0], ink[1], ink[2], ink[3]], bg);
            return { fg, r: ratio(fg, bg), plain: ratio(plain, bg), fade: op * Number(sc.opacity), size: area(shape), marked: !!shape.closest("[data-faded]"), drawn: drawnBy(shape) };
          })
          .filter((x): x is { fg: RGBA; r: number; plain: number; fade: number; size: number; marked: boolean; drawn: string | undefined } => x !== null);
        if (!marks.length) continue;
        // A chart's every slice is judged on its own, so a faded slice can't hide a failing one; an icon by its
        // largest shape.
        const judgedAll = chart ? marks : [[...marks].sort((a, b) => b.size - a.size)[0]];
        for (const judged of judgedAll) {
          if (judged.r >= 3) continue;
          const f: Finding = { kind: "icon", text: el.closest("[aria-label]")?.getAttribute("aria-label") ?? "", ratio: +judged.r.toFixed(2), need: 3, fg: toHex(judged.fg), bg: toHex(bg), path: pathOf(el), drawn: judged.drawn };
          if (judged.marked && judged.fade < 1 && judged.plain >= 3) faded.push(f);
          else if (chart) findings.push(f);
          else record(f, judged.plain, judged.fade);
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
        // Pairs a board draws below the bar (src/design/drawnBelow.ts), as this theme's token values: listed as
        // "drawn", not failed. Nothing else below the bar is let through.
        const values = await page.evaluate(
          (names) => names.map((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim().toUpperCase()),
          drawnBelow.flatMap((d) => [d.fg, d.bg]),
        );
        const allowed = new Set(drawnBelow.flatMap((d, i) => (d.theme === v.theme ? [`${d.drawn} ${values[2 * i]} on ${values[2 * i + 1]}`] : [])));
        const isDrawn = (f: Finding) => (f.kind === "mark" || f.kind === "icon") && !!f.drawn && allowed.has(`${f.drawn} ${f.fg} on ${f.bg}`);
        const drawn = m.findings.filter(isDrawn);
        const findings = m.findings.filter((f) => !isDrawn(f));
        writeFileSync(`${outDir}/${s.board}${v.suffix}.json`, JSON.stringify({ stepError: err, findings, faded: m.faded, drawn, offPalette }, null, 2));
        if (err && !(`${s.board}${v.suffix}` in stepSkips)) failures.push(`${v.suffix || "light"} steps stopped short: ${err}`);
        for (const f of findings) failures.push(`${v.suffix || "light"} ${f.kind} "${f.text}" ${f.ratio}:1 (needs ${f.need}) ${f.fg} on ${f.bg} at ${f.path}`);
      } finally {
        await afterShot(audit as Audit, s);
      }
    }
    await resetLanguage(audit as Audit, s);
    expect(failures, failures.join("\n")).toEqual([]);
  });
}
