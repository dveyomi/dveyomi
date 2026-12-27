/**
 * Points a design canvas board at pocket.css: each typed value in a board's inline styles that matches a
 * design system value exactly becomes its shared name (var(--accent), var(--text-caption), var(--space-4)…).
 * Anything else stays as typed and is reported, so drift is listed rather than guessed. Only style
 * attributes change: words, links, scripts and the board's own <style> block are left alone, and a value
 * with a {{template}} in it is skipped.
 *
 * Two kinds of board: editable ones (markup inside <x-dc>, after </helmet>) and finished pages saved without
 * an <x-dc> section (everything inside <body>). Dark boards (DK-…) are matched against the dark colours and
 * get data-theme="dark" on their root element. Run with `npm run canvas:convert`; see
 * docs/design/canvas/convert-boards.md.
 */

export type Theme = "light" | "dark";
export type ConvertResult = { html: string; changed: number; kept: Record<string, number> };

// A colour's name depends on what it paints: text, a fill, or a line.
const ROLE: Record<"color" | "background" | "border", string[]> = {
  color: ["text", "muted", "muted-2", "accent-fg", "accent-tint-ink", "danger-fg", "warning-fg", "positive-fg", "sky-ink", "accent-ink", "accent-inverse", "inverse-soft"],
  background: ["bg", "card", "card-raised", "accent", "accent-tint", "accent-soft", "inverse", "danger", "danger-tint", "warning", "warning-tint", "positive", "positive-tint", "sky-tint", "track", "bar-from", "accent-2", "split-1", "split-2"],
  border: ["border-line", "border", "border-field", "border-control", "accent-selected", "accent-banner-border"],
};
const TEXT: Record<string, string> = { "56": "amount", "44": "hero", "40": "display", "36": "total", "34": "amount-card", "26": "hero-cents", "24": "figure", "22": "page", "20": "title", "17": "heading", "16": "body", "15": "row", "14": "label", "13": "caption", "12": "micro", "11": "cell", "10": "nano" };
const RADIUS: Record<string, string> = { "999": "pill", "24": "sheet", "20": "lg", "16": "md", "12": "field", "10": "cell", "8": "sm" };
export const LINK = '<link rel="stylesheet" href="pocket.css">';

function block(css: string, start: string): string {
  const i = css.indexOf(start);
  if (i < 0) throw new Error(`pocket.css has no "${start}" block`);
  return css.slice(i, css.indexOf("\n}", i));
}
const defs = (text: string) => new Map([...text.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
const norm = (v: string) =>
  v
    .toLowerCase()
    .replace(/rgba?\(([^)]*)\)/g, (_, inner: string) => `rgb(${inner.trim().split(/[\s,/]+/).filter(Boolean).join(",")})`)
    .replace(/\s+/g, "")
    .replace(/(?<![\d.])\.(\d)/g, "0.$1"); // .06 and 0.06 are the same number
const toHex = (r: string, g: string, b: string) => `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

export function convertBoard(pocketCss: string, html: string, opts: { theme?: Theme; phone?: boolean } = {}): ConvertResult {
  const theme = opts.theme ?? "light";
  const shared = defs(block(pocketCss, "/* Shared by both themes */"));
  const colours = defs(block(pocketCss, theme === "dark" ? "/* Dark: chosen in Settings */" : "/* Light (default) */"));
  const light = defs(block(pocketCss, "/* Light (default) */"));

  const byHex = new Map<string, string[]>();
  for (const [k, v] of colours) if (/^#[0-9a-f]{6}$/i.test(v)) byHex.set(v.toUpperCase(), [...(byHex.get(v.toUpperCase()) ?? []), k.slice(2)]);
  const space = new Map([...shared].filter(([k]) => k.startsWith("--space-")).map(([k, v]) => [v.replace("px", ""), k.slice(2)]));
  // Shadows are themed in the light block; dark boards keep theirs as typed unless they match.
  const shadows = new Map([...(theme === "dark" ? colours : light)].filter(([k]) => k.startsWith("--shadow-")).map(([k, v]) => [norm(v), k.slice(2)]));

  const kept: Record<string, number> = {};
  let changed = 0;
  const keep = (what: string) => (kept[what] = (kept[what] ?? 0) + 1);

  const colourName = (prop: string, hex: string): string | undefined => {
    const role: keyof typeof ROLE = prop === "color" ? "color" : prop.startsWith("border") || prop === "outline" || prop === "stroke" ? "border" : "background";
    const names = byHex.get(hex.toUpperCase()) ?? [];
    for (const r of role === "background" ? (["background", "border"] as const) : ([role] as const)) {
      const hit = ROLE[r].find((n) => names.includes(n));
      if (hit) return hit;
    }
    const plain = names.filter((n) => !n.startsWith("bar-") && !n.startsWith("google"));
    return plain.length === 1 ? plain[0] : undefined;
  };

  const declaration = (prop: string, value: string): string => {
    const p = prop.trim().toLowerCase();
    const v = value.trim();
    if (p === "font-size") {
      const n = v.match(/^(\d+)px$/)?.[1];
      if (n && TEXT[n]) return changed++, `var(--text-${TEXT[n]})`;
      return keep(`font-size ${v}`), v;
    }
    if (p === "border-radius") {
      const n = v.match(/^(\d+)px$/)?.[1];
      if (n && RADIUS[n]) return changed++, `var(--radius-${RADIUS[n]})`;
      if (v !== "0" && v !== "0px") keep(`radius ${v}`);
      return v;
    }
    if (["padding", "margin", "gap", "column-gap", "row-gap"].includes(p) || p.startsWith("padding-") || p.startsWith("margin-")) {
      return v.replace(/(?<![-\d.])(\d+)px/g, (all, n: string) => {
        if (space.has(n)) return changed++, `var(--${space.get(n)})`;
        if (n !== "0") keep(`${p.split("-")[0]} ${n}px`);
        return all;
      });
    }
    if (p === "box-shadow") {
      const hit = shadows.get(norm(v));
      if (hit) return changed++, `var(--${hit})`;
      return keep(`shadow ${v}`), v;
    }
    const swap = (all: string, hex: string) => {
      const name = colourName(p, hex);
      if (name) return changed++, `var(--${name})`;
      return keep(`colour ${hex.toUpperCase()} (${p})`), all;
    };
    return v
      .replace(/#([0-9a-f])([0-9a-f])([0-9a-f])\b/gi, (all, r: string, g: string, b: string) => swap(all, `#${r}${r}${g}${g}${b}${b}`))
      .replace(/rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)/g, (all, r: string, g: string, b: string) => swap(all, toHex(r, g, b)))
      .replace(/#[0-9a-f]{6}\b/gi, (all) => swap(all, all));
  };

  const style = (s: string) =>
    s
      .split(";")
      .map((decl) => {
        const at = decl.indexOf(":");
        if (at < 0 || decl.includes("{{")) return decl;
        const prop = decl.slice(0, at);
        const value = decl.slice(at + 1);
        return `${prop}:${value.match(/^\s*/)?.[0] ?? ""}${declaration(prop, value)}`;
      })
      .join(";");

  if (html.includes(LINK)) throw new Error("this board already links pocket.css");
  const parts = splitBoard(html);
  let markup = parts.markup.replace(/style="([^"]*)"/g, (_, s: string) => `style="${style(s)}"`);
  const root = [theme === "dark" ? 'data-theme="dark"' : "", opts.phone ? 'data-size="phone"' : ""].filter(Boolean).join(" ");
  if (root) markup = markup.replace(/<div((?: [a-z-]+="[^"]*")*?) style="(?=[^"]*width:)/, `<div$1 ${root} style="`);
  return { html: parts.join(linkPocketCss(parts.head), markup), changed, kept };
}

/** The board's parts: its head, the markup to convert, and the rest (helmet, scripts) to keep as it is. */
function splitBoard(html: string) {
  const editable = html.includes("<x-dc>");
  const [open, close] = editable ? ["<x-dc>", "</x-dc>"] : ["<body>", "</body>"];
  const [head, rest] = splitAt(html, open);
  const [inner, tail] = splitAt(rest, close);
  const helmetEnd = editable ? inner.indexOf("</helmet>") : -1;
  const kept = helmetEnd >= 0 ? inner.slice(0, helmetEnd) : "";
  const markup = helmetEnd >= 0 ? inner.slice(helmetEnd) : inner;
  return { head, markup, join: (newHead: string, newMarkup: string) => newHead + open + kept + newMarkup + close + tail };
}

/** Links pocket.css after the board's support.js line, or after <title> on a saved page. */
function linkPocketCss(head: string): string {
  const support = '<script src="./support.js"></script>';
  const linked = head.includes(support) ? head.replace(support, `${support}\n${LINK}`) : head.replace(/(<\/title>)/, `$1\n${LINK}`);
  if (linked === head) throw new Error("no support.js line or <title> to put the pocket.css link after");
  return linked;
}

function splitAt(text: string, marker: string): [string, string] {
  const i = text.indexOf(marker);
  if (i < 0) throw new Error(`no ${marker} in this board`);
  return [text.slice(0, i), text.slice(i + marker.length)];
}
