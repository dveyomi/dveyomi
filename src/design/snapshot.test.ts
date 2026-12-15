import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const DESIGN = path.join(ROOT, "docs", "design");
const read = (f: string) => readFileSync(f, "utf8");

const boards = [...read(path.join(DESIGN, "inventory.md")).matchAll(/^### (\S+) · (\S+)/gm)].map(
  (m) => ({ id: m[1], kind: m[2] }),
);

describe("the 15 Dec design snapshot", () => {
  it("every board in the inventory has its image and its source", () => {
    expect(boards.length).toBeGreaterThanOrEqual(195);
    const missing = boards.flatMap(({ id }) =>
      [`boards/${id}.png`, `source/${id}.html`].filter((f) => !existsSync(path.join(DESIGN, f))),
    );
    expect(missing).toEqual([]);
  });

  it("counts 51 NEW and 112 redesigned boards", () => {
    expect(boards.filter((b) => b.kind === "NEW")).toHaveLength(51);
    expect(boards.filter((b) => b.kind === "redesigned")).toHaveLength(112);
  });

  it("rules.md numbers every rule once", () => {
    const numbers = [...read(path.join(DESIGN, "rules.md")).matchAll(/\*\*R(\d+) ·/g)].map((m) =>
      Number(m[1]),
    );
    expect([...numbers].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 111 }, (_, i) => i + 1),
    );
  });

  it("the rules file points at the snapshot, not the old canvas", () => {
    const rules = read(path.join(ROOT, "docs", "design-system-rules.md"));
    expect(rules).toContain("docs/design/boards");
    expect(rules).not.toContain("Ky5Rb42xcoZ24WoeSWGRbj");
  });
});
