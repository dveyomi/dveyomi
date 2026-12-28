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

describe("convertBoard: values already in the design system, written another way", () => {
  it("reads a shadow with its colour first and 0px, sheet corners as four values, and 28 px text", () => {
    const { html, kept } = convertBoard(
      css,
      editable(
        '<div style="box-shadow: rgba(30, 31, 43, 0.06) 0px 1px 2px, rgba(30, 31, 43, 0.05) 0px 4px 16px; border-radius: 24px 24px 0 0; font-size: 28px">x</div><div style="border-radius: 0 0 20px 20px">y</div>',
      ),
    );
    expect(html).toContain("box-shadow: var(--shadow-card)");
    expect(html).toContain("border-radius: var(--radius-sheet) var(--radius-sheet) 0 0");
    expect(html).toContain("font-size: var(--text-ring)");
    expect(html).toContain("border-radius: 0 0 var(--radius-lg) var(--radius-lg)");
    expect(kept).toEqual({});
  });
});

describe("convertBoard with tidy: the decisions of 28 Dec (docs/design/audit/2026-12-28-off-system-values.md)", () => {
  const tidy = (markup: string, theme: "light" | "dark" = "light") => convertBoard(css, editable(markup), { theme, tidy: true });

  it("moves in-between spacing onto the scale: 6→8, 10→12, 14→16, 3→2, 5→4, 18→16, 22→24", () => {
    const { html } = tidy('<div style="padding: 14px 10px; gap: 6px; margin: 3px 5px; padding-left: 18px; padding-right: 22px">x</div>');
    expect(html).toContain(
      'style="padding: var(--space-4) var(--space-3); gap: var(--space-2); margin: 2px var(--space-1); padding-left: var(--space-4); padding-right: var(--space-6)"',
    );
  });

  it("follows the app's text sizes: 18 → title (20), 30 → ring (28)", () => {
    const { html } = tidy('<b style="font-size: 18px">a</b><b style="font-size: 30px">b</b>');
    expect(html).toContain('style="font-size: var(--text-title)"');
    expect(html).toContain('style="font-size: var(--text-ring)"');
  });

  it("rounds thin bars as pills and gives chart bars 4 px tops", () => {
    const { html } = tidy('<i style="height: 3px; border-radius: 2px"></i><i style="border-radius: 3px 3px 1px 1px"></i><i style="border-radius: 6px 6px 3px 3px"></i>');
    expect(html).toContain('style="height: 3px; border-radius: var(--radius-pill)"');
    expect(html.match(/border-radius: var\(--radius-bar\) var\(--radius-bar\) 0 0/g)).toHaveLength(2);
  });

  it("gives the + button, the nav and the menus the app's floating shadow", () => {
    const { html } = tidy(
      '<a style="box-shadow: 0 6px 18px rgba(74,91,217,0.35)"></a><nav style="box-shadow: 0 4px 20px rgba(30,31,43,0.12)"></nav><ul style="box-shadow: 0 8px 30px rgba(30,31,43,0.18)"></ul>',
    );
    expect(html.match(/box-shadow: var\(--shadow-float\)/g)).toHaveLength(3);
  });

  it("moves old-palette colours to their tokens, and the old lime note to the brand tint's ink and edge", () => {
    const { html } = tidy('<p style="background: #E3F2EC; color: #9A6B00; border: 1px solid #DCEFA0"><span style="color: #2E3B00">x</span></p>');
    expect(html).toContain('style="background: var(--positive-tint); color: var(--warning-fg); border: 1px solid var(--accent-banner-border)"');
    expect(html).toContain('style="color: var(--accent-tint-ink)"');
  });

  it("dark boards: the raised surface is card-raised; the dark bar gradient's end (#8B7BEA) is right and stays", () => {
    const { html } = tidy('<div style="background: #353642"></div><i style="background: #8B7BEA"></i>', "dark");
    expect(html).toContain('style="background: var(--card-raised)"');
    expect(html).toContain("var(--bar-to)");
  });

  it("leaves the yellow notes and the phone keyboard as they are", () => {
    const { html } = tidy('<div style="background: #FFF6D6; color: #4D3D00; border: 1px solid #C99700">note</div><div style="color: #000000; font-size: 9px; box-shadow: 0 1px 0 rgba(0,0,0,0.3)">q</div>');
    expect(html).toContain('style="background: #FFF6D6; color: #4D3D00; border: 1px solid #C99700"');
    expect(html).toContain('style="color: #000000; font-size: 9px; box-shadow: 0 1px 0 rgba(0,0,0,0.3)"');
  });

  it("runs over a board that already links pocket.css, without linking it twice", () => {
    const linked = editable('<div style="gap: 10px; font-size: 18px; border-radius: 2px; box-shadow: 0 4px 20px rgba(30,31,43,0.12)">x</div>').replace("</script>\n", `</script>\n${LINK}\n`);
    const { html } = convertBoard(css, linked, { tidy: true });
    expect(html.split(LINK)).toHaveLength(2);
    expect(html).toContain('style="gap: var(--space-3); font-size: var(--text-title); border-radius: var(--radius-pill); box-shadow: var(--shadow-float)"');
    const again = convertBoard(css, html, { tidy: true });
    expect(again.html).toBe(html);
    expect(again.changed).toBe(0);
    expect(again.kept).toEqual({});
  });

  it("without tidy, decisions aren't applied: only exact matches change", () => {
    const { html } = convertBoard(css, editable('<div style="gap: 10px; font-size: 18px">x</div>'));
    expect(html).toContain('style="gap: 10px; font-size: 18px"');
  });
});
