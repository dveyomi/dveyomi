import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { convertBoard, LINK } from "./canvasConvert";

const root = path.resolve(import.meta.dirname, "../..");
const css = readFileSync(path.join(root, "docs/design/canvas/pocket.css"), "utf8");

const editable = (markup: string) =>
  `<!doctype html><html><head><title>B</title>\n<script src="./support.js"></script>\n</head><body><x-dc><helmet><style>.a{color:#4A5BD9}</style></helmet>${markup}</x-dc><script type="text/x-dc">class C {}</script></body></html>`;

describe("convertBoard: points a canvas board at pocket.css", () => {
  it("swaps exact design system values for their names, and links pocket.css after support.js", () => {
    const { html, changed, kept } = convertBoard(
      css,
      editable('<div style="width: 390px; background: #F4F4F8; padding: 16px 12px; font-size: 13px; color: #4A5BD9; border-radius: 20px">Hi</div>'),
    );
    expect(html).toContain('<script src="./support.js"></script>\n' + LINK);
    expect(html).toContain(
      'style="width: 390px; background: var(--bg); padding: var(--space-4) var(--space-3); font-size: var(--text-caption); color: var(--accent-fg); border-radius: var(--radius-lg)"',
    );
    expect(changed).toBe(6);
    expect(kept).toEqual({});
  });

  it("keeps and reports a value the design system doesn't have, rather than guessing", () => {
    const { html, kept } = convertBoard(css, editable('<div style="color: #123456; font-size: 19px; gap: 7px">x</div>'));
    expect(html).toContain('style="color: #123456; font-size: 19px; gap: 7px"');
    expect(kept).toEqual({ "colour #123456 (color)": 1, "font-size 19px": 1, "gap 7px": 1 });
  });

  it("names a split bar's parts by the new split colours", () => {
    const { html } = convertBoard(css, editable('<span style="background: #9AA4EE"></span>'));
    expect(html).toContain('style="background: var(--split-2)"');
  });

  it("leaves words, the board's own <style>, scripts and {{template}} values alone", () => {
    const { html } = convertBoard(css, editable('<a href="#4A5BD9" style="width: {{s.w}}; color: #4A5BD9">#4A5BD9</a>'));
    expect(html).toContain('.a{color:#4A5BD9}');
    expect(html).toContain('href="#4A5BD9"');
    expect(html).toContain('width: {{s.w}}; color: var(--accent-fg)');
    expect(html).toContain('>#4A5BD9</a>');
  });

  it("dark boards use the dark colours and get data-theme=\"dark\" on their root", () => {
    const { html } = convertBoard(css, editable('<div style="width: 390px; background: #101116; color: #8A95EC">x</div>'), { theme: "dark" });
    expect(html).toContain('<div data-theme="dark" style="width: 390px; background: var(--bg)');
    expect(html).toContain("var(--split-2)");
  });

  it("converts a finished page with no <x-dc> section, and reads rgb() colours", () => {
    const page = `<!doctype html><html><head><title>B7e</title></head><body><div style="width: 390px; background: rgb(74, 91, 217)">x</div></body></html>`;
    const { html } = convertBoard(css, page);
    expect(html).toContain(`<title>B7e</title>\n${LINK}`);
    expect(html).toContain("background: var(--accent)");
  });

  it("refuses a board that already links pocket.css", () => {
    expect(() => convertBoard(css, editable("").replace("</title>", `</title>${LINK}`))).toThrow(/already links/);
  });
});

describe("convertBoard: the saved \"NOT EDITABLE YET\" copies", () => {
  const page = (body: string) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>DP</title><style>body{margin:0}</style></head><body>${body}</body></html>`;

  it("reads three-digit colours (#fff) and shadows written with a bare decimal (.06)", () => {
    const { html, kept } = convertBoard(
      css,
      page('<div style="width: 390px; background: #fff; box-shadow: 0 1px 2px rgba(30,31,43,.06), 0 4px 16px rgba(30,31,43,.05)">x</div>'),
    );
    expect(html).toContain("background: var(--card)");
    expect(html).toContain("box-shadow: var(--shadow-card)");
    expect(kept).toEqual({});
  });
});
