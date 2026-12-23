import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { builtBoards, builtFlows, laterBoards, scenarios } from "../../e2e/audit/scenarios";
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
 * The inventory's shared sections: DS (15 Dec) and MX (21 Dec), holding the shared sheets, pickers,
 * skeletons and the nav motion.
 */
const SHARED = new Set(["DS", "MX"]);
/**
 * A board's flow is the inventory's, so a mislabelled shot can't exempt it. Only the boards the
 * inventory files under a shared section take their shot's flow: each belongs to the screen it sits on
 * (SL2 is the Budget screen, flow D).
 */
const flowOf = (b: Board) => (SHARED.has(b.flow) ? (shots.find((s) => s.board === b.id)?.flow ?? b.flow) : b.flow);
/**
 * Built: its flow's task has run (or the board was built ahead of it), and no later task is named for it.
 * A board added to a built flow after its task ran (the 21 Dec snapshot) waits in `laterBoards`.
 */
const isBuilt = (b: Board) => (builtFlows.includes(flowOf(b)) || b.id in builtBoards) && !(b.id in laterBoards);
/** A shot that can't reach its board: it says what it needs, or its route doesn't exist yet. */
const unreachable = shots.filter((s) => s.needs || s.route === "new").map((s) => s.board);

describe("every board we build can be compared with its board", () => {
  it("reads the inventory", () => {
    expect(inventory.length).toBeGreaterThan(150);
    expect(built.find((b) => b.id === "D9")).toEqual({ id: "D9", kind: "redesigned", flow: "D" });
    expect(inventory.find((b) => b.id === "RP1")?.kind).toBe("do-not-build");
    expect(built.find((b) => b.id === "B1q")).toEqual({ id: "B1q", kind: "NEW", flow: "B" });
    expect(new Set(built.map((b) => b.flow))).toEqual(new Set(["A", "B", "C", "CT", "D", "E", "F", "G", "H1", "H2", "H3", "H4", "H5", "I", "MX"]));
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
      .filter((g) => isBuilt(built.find((b) => b.id === g.board)!))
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
    const mislabelled = built.filter((b) => !SHARED.has(b.flow)).filter((b) => shots.some((s) => s.board === b.id && s.flow !== b.flow));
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

  it("laterBoards names only boards of built flows, each waiting for a named task, unreachable for now, and logged for David", () => {
    const decisions = readFileSync(join(root, "docs/design/decisions-for-david.md"), "utf8");
    const later = Object.entries(laterBoards);
    // Only a built flow needs the exemption; a board of a flow still to do is reported by its flow.
    expect(later.filter(([id]) => !built.some((b) => b.id === id && builtFlows.includes(flowOf(b)))).map(([id]) => id)).toEqual([]);
    expect(later.filter(([, task]) => !/^Task \d+[a-z]?$/.test(task)).map(([id]) => id)).toEqual([]);
    // Once its screen can be reached, it comes off the list and is held to the built-flow rules.
    expect(later.filter(([id]) => !unreachable.includes(id)).map(([id]) => id)).toEqual([]);
    expect(later.filter(([id]) => !new RegExp(`\\b${id}\\b`).test(decisions)).map(([id]) => id)).toEqual([]);
  });
});

/**
 * What isn't built yet is reported as such, never as passing: one todo per task (laterBoards) and per flow
 * still to do, naming its boards.
 */
describe("not built yet", () => {
  const byTask = new Map<string, string[]>();
  for (const [id, task] of Object.entries(laterBoards)) byTask.set(task, [...(byTask.get(task) ?? []), id]);
  for (const [task, ids] of byTask) it.todo(`${task}: ${ids.join(", ")}`);
  const byFlow = new Map<string, string[]>();
  for (const b of built.filter((b) => !isBuilt(b) && !(b.id in laterBoards))) byFlow.set(flowOf(b), [...(byFlow.get(flowOf(b)) ?? []), b.id]);
  for (const [flow, ids] of byFlow) it.todo(`flow ${flow}: ${ids.join(", ")}`);
});

/**
 * Every dark board (DK-<ID>) has a dark side-by-side (Task 13): compare.spec.ts writes compare/<ID>-dark.png with
 * DK-<ID>.png beside the app for every reachable shot of <ID>, so each DK board needs a shot of its screen that
 * can reach it. gaps.json may never excuse one (it lists only boards we build, and a DK board's screen is one).
 */
export function darkBoards(files: string[], markdown: string): { id: string; screen: string }[] {
  const fromFiles = files.filter((f) => /^DK-.+\.png$/.test(f)).map((f) => f.slice(0, -4));
  const fromInventory = inventoryBoards(markdown)
    .map((b) => b.id)
    .filter((id) => id.startsWith("DK-"));
  return [...new Set([...fromFiles, ...fromInventory])].sort().map((id) => ({ id, screen: id.slice(3) }));
}

describe("every dark board has a dark side-by-side", () => {
  const dark = darkBoards(readdirSync(join(root, "docs/design/boards")), readFileSync(join(root, "docs/design/inventory.md"), "utf8"));
  const reachableIds = new Set(shots.filter((s) => !s.needs && s.route !== "new").map((s) => s.board));

  it("finds the 32 DK boards (the 15 Dec 20 and the 21 Dec 12), as files and in the inventory", () => {
    expect(dark.length).toBe(32);
    expect(dark.map((d) => d.id)).toContain("DK-I9");
    expect(darkBoards(["DK-X1.png", "B1.png", "DK-X1.html"], "## DK · Dark\n### DK-X2 · reference\n").map((d) => d.id)).toEqual(["DK-X1", "DK-X2"]);
  });

  it("each DK board has its board image and its source", () => {
    const missing = dark.filter((d) => !existsSync(join(root, `docs/design/boards/${d.id}.png`)) || !existsSync(join(root, `docs/design/source/${d.id}.html`)));
    expect(missing.map((d) => d.id)).toEqual([]);
  });

  it("each DK board's screen has a shot that reaches it, so compare.spec.ts writes its -dark image", () => {
    expect(dark.filter((d) => !reachableIds.has(d.screen)).map((d) => d.id)).toEqual([]);
  });

  it("no DK board's screen is listed in gaps.json", () => {
    const listed = new Set(gaps.map((g) => g.board));
    expect(dark.filter((d) => listed.has(d.screen) || listed.has(d.id)).map((d) => d.id)).toEqual([]);
  });
});
