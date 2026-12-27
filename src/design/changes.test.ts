import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseChange, readChanges, TOUCHED } from "./changes";

const root = path.resolve(import.meta.dirname, "../..");
const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 12);

const sample = [
  "# Bars use the split pair",
  "",
  "- **Date:** 2026-12-27",
  "- **Touched:** App · pocket.css",
  "- **Pull request:** [#71](https://github.com/dveyomi/dveyomi/pull/71)",
  "- **What:** card and cash in two colours.",
  "- **Why:** the old cash colour was too close.",
  "- **pocket.css:** `e8154035b07e` · Canvas: updated, version `1798370583-83b2`",
  "",
].join("\n");

describe("one change file (parseChange)", () => {
  it("reads the title, date, what it touched and the pocket.css fingerprint", () => {
    expect(parseChange("2026-12-27-bars.md", sample)).toEqual({
      file: "2026-12-27-bars.md",
      title: "Bars use the split pair",
      date: "2026-12-27",
      touched: ["App", "pocket.css"],
      pr: 71,
      fingerprint: "e8154035b07e",
      problems: [],
    });
  });

  it("names every problem: a bad file name, a date that isn't the name's, a missing part, an unknown area", () => {
    const bad = sample.replace("2026-12-27\n", "2026-12-26\n").replace(/- \*\*Why:\*\*.*\n/, "").replace("App ·", "Phone ·");
    expect(parseChange("bars.md", bad).problems).toEqual([
      "the name doesn't start with a date (YYYY-MM-DD-topic.md)",
      "Date isn't the name's date",
      "no Why line",
      'Touched has "Phone"; use App, Canvas, pocket.css, Database, Docs or Code',
    ]);
  });

  it("a pocket.css change carries the file's fingerprint and where the canvas stands", () => {
    const noPrint = sample.replace(/- \*\*pocket\.css:\*\*.*\n/, "");
    expect(parseChange("2026-12-27-bars.md", noPrint).problems).toEqual([
      "Touched has pocket.css but there's no pocket.css line with its fingerprint and the canvas version",
    ]);
    const noCanvas = sample.replace(" · Canvas: updated, version `1798370583-83b2`", "");
    expect(parseChange("2026-12-27-bars.md", noCanvas).problems).toEqual([
      "Touched has pocket.css but there's no pocket.css line with its fingerprint and the canvas version",
    ]);
  });
});

describe("the changes folder (docs/changes)", () => {
  const changes = readChanges(path.join(root, "docs/changes"));

  it("every file has its parts", () => {
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.filter((c) => c.problems.length > 0).map((c) => `${c.file}: ${c.problems.join("; ")}`)).toEqual([]);
  });

  it("is read newest first, and on the same day the latest pull request first", () => {
    const dates = changes.map((c) => c.date);
    expect(dates).toEqual([...dates].sort().reverse());
    const order = (n: number) => changes.findIndex((c) => c.pr === n);
    expect(order(72)).toBeLessThan(order(71));
    expect(order(71)).toBeLessThan(order(69));
  });

  it("has an entry for the pocket.css in the repo: a change to the file needs one, and a copy to the canvas", () => {
    const now = fingerprint(readFileSync(path.join(root, "docs/design/canvas/pocket.css"), "utf8"));
    expect(
      changes.map((c) => c.fingerprint),
      "add a file to docs/changes for this pocket.css (Touched: pocket.css), and copy the file to the canvas",
    ).toContain(now);
  });

  it("knows the areas a change can touch", () => {
    expect(TOUCHED).toEqual(["App", "Canvas", "pocket.css", "Database", "Docs", "Code"]);
  });
});
