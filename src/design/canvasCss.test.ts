import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCanvasCss } from "./canvasCss";

const root = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
const built = buildCanvasCss(read("src/design/tokens.css"), read("src/app/globals.css"));

describe("the design canvas's shared style file (pocket.css)", () => {
  it("matches the app's tokens: run `npm run canvas:css`, copy the file to the canvas, and log it in CHANGELOG.md", () => {
    expect(read("docs/design/canvas/pocket.css")).toBe(built);
  });

  it("has the app's values: brand, row text 16 px, both themes, and a text style per size", () => {
    expect(built).toMatch(/--text-row: 16px;/);
    expect(built).toMatch(/\[data-theme="dark"\] \{/);
    expect(built).not.toMatch(/:root\[data-theme/);
    expect(built).toMatch(/\.pk-text-row \{ font-size: var\(--text-row\); line-height: var\(--leading-title\); \}/);
    expect(built).not.toMatch(/font-geist-sans/);
  });

  it("lets a wide board (DS boards are 860) show phone sizes: data-size=\"phone\" undoes the 768px step", () => {
    const phone = built.match(/\[data-size="phone"\] \{([^}]*)\}/)?.[1] ?? "";
    expect(phone).toMatch(/--text-title: 20px;/);
    expect(phone).toMatch(/--text-heading: 17px;/);
    expect(phone).toMatch(/--text-hero: 44px;/);
    expect(phone).not.toMatch(/--text-row/);
  });

  it("loads nothing from the network (the canvas allows only each board's own font link)", () => {
    expect(built).not.toMatch(/@import|url\(\s*["']?https?:/);
  });
});
