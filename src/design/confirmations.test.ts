import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Every confirmation looks and reads the same (H4-7, audit 24 Dec): the ds danger button naming what goes,
// then a text button "Keep it". The category, fund, debt, recurring and import ones had a blue or grey
// button and said "Cancel", "Keep debt" or "Keep it" in turn.
const SRC = path.join(import.meta.dirname, "..");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [full] : [];
  });
}
const rel = (f: string) => path.relative(SRC, f);

/** Each `<BottomSheet … role="alertdialog" …>…</BottomSheet>` in a file. */
const confirmations = (source: string) => [...source.matchAll(/<BottomSheet\b[\s\S]*?<\/BottomSheet>/g)].map((m) => m[0]).filter((sheet) => /\brole="alertdialog"/.test(sheet));
/** Each button's variant and what's inside it (the label, after the opening tag's last "}>" or ">"). */
const buttons = (sheet: string) =>
  [...sheet.matchAll(/<Button\b([\s\S]*?)<\/Button>/g)].map((m) => ({ variant: /variant="(\w+)"/.exec(m[1])?.[1] ?? "", label: m[1].slice(m[1].search(/"\s*>|}\s*>/) + 1).replace(/^[\s}>]*/, "").trim() }));

const sheets = walk(path.join(SRC, "components"))
  .filter((f) => !f.includes(path.join("components", "ds") + path.sep))
  .flatMap((f) => confirmations(readFileSync(f, "utf8")).map((sheet) => ({ file: rel(f), sheet })));

describe("every confirmation is the same (H4-7)", () => {
  it("finds the app's confirmations (guards the regex)", () => {
    expect(sheets.length).toBeGreaterThanOrEqual(7);
  });

  it("the action is the ds danger button; no blue or grey button in a confirmation", () => {
    const found = sheets.flatMap(({ file, sheet }) => buttons(sheet).filter((b) => b.variant === "primary" || b.variant === "tonal").map((b) => `${file}: ${b.variant} ${b.label}`));
    expect(found).toEqual([]);
  });

  it("the way out is a text button reading Keep it (or Close when there's nothing to confirm)", () => {
    const found = sheets.flatMap(({ file, sheet }) =>
      buttons(sheet)
        .filter((b) => b.variant === "text" && !/m\.common\.keepIt|m\.common\.close/.test(b.label))
        .map((b) => `${file}: ${b.label}`),
    );
    expect(found).toEqual([]);
  });

  it("the guard sees a grey Cancel (guards the regex)", () => {
    const bad = `<BottomSheet open role="alertdialog"><Button size="bottom" variant="tonal" onClick={x}>{m.common.cancel}</Button></BottomSheet>`;
    expect(buttons(confirmations(bad)[0])).toEqual([{ variant: "tonal", label: "{m.common.cancel}" }]);
  });
});
