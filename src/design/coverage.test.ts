import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { builtBoards, builtFlows, scenarios } from "../../e2e/audit/scenarios";
import { noBoard, shots } from "../../e2e/audit/shots";

/**
 * Every board we build must be reachable for the side-by-side (David, 15 Dec: an unreachable board is a
 * failure, not a gap). Each NEW or redesigned board in docs/design/inventory.md needs a shot in
 * e2e/audit/shots.ts and an account in e2e/audit/scenarios.ts, and may be listed in e2e/audit/gaps.json
 * only while its flow's task hasn't run (scenarios.ts `builtFlows`). compare.spec.ts then fails a run in
 * which a requested board writes no compare/<ID>.png.
 */

type Board = { id: string; kind: string; flow: string };

/** The inventory's boards: "### <ID> · <Kind>" under "## <Flow> · …". */
export function inventoryBoards(markdown: string): Board[] {
  const boards: Board[] = [];
  let flow = "";
  for (const line of markdown.split("\n")) {
    const section = /^## (\S+) · /.exec(line);
    if (section) flow = section[1];
    const board = /^### (\S+) · (NEW|redesigned|reference|do-not-build)\s*$/.exec(line);
    if (board) boards.push({ id: board[1], kind: board[2], flow });
  }
  return boards;
}

const root = process.cwd();
const inventory = inventoryBoards(readFileSync(join(root, "docs/design/inventory.md"), "utf8"));
const built = inventory.filter((b) => b.kind === "NEW" || b.kind === "redesigned");
const gaps: { board: string; flow: string; reason?: string }[] = JSON.parse(readFileSync(join(root, "e2e/audit/gaps.json"), "utf8"));
const shotIds = new Set(shots.map((s) => s.board));
/**
 * A board's flow is the inventory's, so a mislabelled shot can't exempt it. Only the boards the
 * inventory files under DS (shared sheets, pickers, skeletons) take their shot's flow: each belongs to
 * the screen it sits on (SL2 is the Budget screen, flow D).
 */
const flowOf = (b: Board) => (b.flow === "DS" ? (shots.find((s) => s.board === b.id)?.flow ?? b.flow) : b.flow);
const isBuilt = (b: Board) => builtFlows.includes(flowOf(b)) || b.id in builtBoards;
/** A shot that can't reach its board: it says what it needs, or its route doesn't exist yet. */
const unreachable = shots.filter((s) => s.needs || s.route === "new").map((s) => s.board);

describe("every board we build can be compared with its board", () => {
  it("reads the inventory", () => {
    expect(inventory.length).toBeGreaterThan(150);
    expect(built.find((b) => b.id === "D9")).toEqual({ id: "D9", kind: "redesigned", flow: "D" });
    expect(inventory.find((b) => b.id === "D9b-tip")?.kind).toBe("do-not-build");
    expect(new Set(built.map((b) => b.flow))).toEqual(new Set(["A", "B", "C", "CT", "D", "DS", "E", "F", "G", "H1", "H2", "H3", "H4", "H5", "I"]));
  });

  it("each NEW or redesigned board has a shot in e2e/audit/shots.ts", () => {
    expect(built.filter((b) => !shotIds.has(b.id)).map((b) => b.id)).toEqual([]);
  });

  it("each NEW or redesigned board, and every shot, has an account in e2e/audit/scenarios.ts", () => {
    expect(built.filter((b) => !scenarios[b.id]).map((b) => b.id)).toEqual([]);
    expect(shots.filter((s) => !scenarios[s.board]).map((s) => s.board)).toEqual([]);
    expect(Object.keys(scenarios).filter((id) => !shotIds.has(id))).toEqual([]);
    expect(noBoard.every((s) => s.board === "")).toBe(true);
  });

  it("no board of a built flow is a gap: gaps.json lists only boards of flows still to do", () => {
    const flows = new Map(built.map((b) => [b.id, flowOf(b)]));
    const stillGaps = gaps
      .filter((g) => flows.has(g.board))
      .filter((g) => builtFlows.includes(flows.get(g.board)!) || g.board in builtBoards)
      .map((g) => g.board);
    expect(stillGaps).toEqual([]);
  });

  it("no shot of a built flow or built board says it needs something or that its route is new", () => {
    const builtIds = new Set(built.filter(isBuilt).map((b) => b.id));
    expect(unreachable.filter((id) => builtIds.has(id))).toEqual([]);
  });

  it("gaps.json is exactly the shots that can't reach their board, plus boards whose step fails", () => {
    const listed = gaps.filter((g) => g.reason !== "step").map((g) => g.board);
    expect([...listed].sort()).toEqual([...unreachable].sort());
  });

  it("a shot in a flow's own section of the inventory carries that flow", () => {
    const mislabelled = built.filter((b) => b.flow !== "DS").filter((b) => shots.some((s) => s.board === b.id && s.flow !== b.flow));
    expect(mislabelled.map((b) => b.id)).toEqual([]);
  });

  it("gaps.json lists only boards we build (never a reference or do-not-build board, nor an unknown one)", () => {
    const ids = new Set(built.map((b) => b.id));
    expect(gaps.filter((g) => !ids.has(g.board)).map((g) => g.board)).toEqual([]);
  });

  it("builtFlows and builtBoards name real flows and boards", () => {
    const flows = new Set(built.map(flowOf));
    expect(builtFlows.filter((f) => !flows.has(f))).toEqual([]);
    expect(Object.keys(builtBoards).filter((id) => !built.some((b) => b.id === id))).toEqual([]);
  });
});
