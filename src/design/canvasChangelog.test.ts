import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 12);

/** Entries are "## <date> · `<12 hex>` · <title>", newest first, each with a "**Canvas:**" line. */
function entries(log: string) {
  return [...log.matchAll(/^## (\d{4}-\d{2}-\d{2}) · `([0-9a-f]{12})` · (.+)$/gm)].map((m, i, all) => ({
    date: m[1],
    print: m[2],
    body: log.slice(m.index + m[0].length, all[i + 1]?.index ?? log.length),
  }));
}

describe("pocket.css change log (docs/design/canvas/CHANGELOG.md)", () => {
  const log = read("docs/design/canvas/CHANGELOG.md");
  const list = entries(log);

  it("its newest entry is for the pocket.css in the repo: a change to the file needs an entry, and a copy to the canvas", () => {
    expect(list[0]?.print, "add an entry at the top of CHANGELOG.md for this pocket.css, and copy the file to the canvas").toBe(
      fingerprint(read("docs/design/canvas/pocket.css")),
    );
  });

  it("every entry says what changed and where the canvas stands, newest first, each file once", () => {
    expect(list.length).toBeGreaterThan(0);
    for (const e of list) {
      expect(e.body, e.print).toMatch(/\*\*What:\*\* \S/);
      expect(e.body, e.print).toMatch(/\*\*Canvas:\*\* \S/);
    }
    const dates = list.map((e) => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(new Set(list.map((e) => e.print)).size).toBe(list.length);
  });
});
