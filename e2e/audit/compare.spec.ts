import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING } from "../session";
import { accountsFor, afterShot, dropAudit, openShot, seedAudit, shoot, type Audit, type Variant } from "./harness";
import { shots } from "./shots";

type Gap = { board: string; reason?: string; needs: string };
const gaps: Gap[] = JSON.parse(readFileSync("e2e/audit/gaps.json", "utf8"));
const stepGaps = new Set(gaps.filter((g) => g.reason === "step").map((g) => g.board));

// The side-by-side: the app at 390px on the left, the board from docs/design/boards on the right, labelled.
//   npm run boards:compare                          every board the sample data can show
//   E2E_BOARDS=D1,B1 npm run boards:compare         just those boards
// Writes compare/<ID>.png (light) and compare/<ID>-dark.png (dark; the board is DK-<ID>.png when the
// canvas has one, else the light board is shown and the label says so). compare/ is git-ignored.
// The boards a shot can't reach yet are listed in e2e/audit/gaps.json. A board whose step fails (the page is
// not in the board's state) gets a "STEP FAILED" banner on its image and fails the run unless gaps.json lists it
// with reason "step"; so a green run means every other image shows the state it says.
// Each board is shown as the account e2e/audit/scenarios.ts names for it (seeded once, only when asked for).
// A requested board with no reachable shot, or one whose run writes no compare/<ID>.png, fails the run.

const on = process.env.E2E_AUDIT === "compare";
const stack = localStack();
const outDir = "compare";
const boardsDir = "docs/design/boards";
let admin: SupabaseClient;
let audit: Partial<Audit> = {};

const wanted = process.env.E2E_BOARDS?.split(",").map((b) => b.trim());
const reachable_ids = new Set(shots.filter((s) => !s.needs).map((s) => s.board));
const reachable = shots.filter((s) => !s.needs && (!wanted || wanted.includes(s.board)));

const variants: (Variant & { label: string })[] = [
  { suffix: "", theme: "light", locale: "en-GB", label: "light" },
  { suffix: "-dark", theme: "dark", locale: "en-GB", label: "dark" },
];

const dataUri = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The app screenshot and the board, side by side and labelled: one small page, screenshotted. */
async function compose(page: Page, o: { app: Buffer; board: Buffer; id: string; title: string; theme: string; boardNote: string; stepError?: string }): Promise<Buffer> {
  const dark = o.theme === "dark";
  await page.setViewportSize({ width: 828, height: 600 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:16px;background:${dark ? "#1b1b1f" : "#e9e9ee"};color:${dark ? "#f2f2f5" : "#1b1b1f"};font:600 13px/1.4 system-ui,sans-serif}
    h1{margin:0 0 12px;font-size:14px}
    .row{display:grid;grid-template-columns:390px 390px;gap:16px;align-items:start}
    .label{margin:0 0 6px}
    .fail{margin:0 0 12px;padding:8px 12px;background:#b3261e;color:#fff;border-radius:6px}
    img{display:block;width:390px;height:auto;border:1px solid ${dark ? "#55555e" : "#b9b9c4"}}
  </style>
  <h1>${esc(o.id)} · ${esc(o.title)} · ${esc(o.theme)}</h1>
  ${o.stepError ? `<p class="fail">STEP FAILED: ${esc(o.stepError)}</p>` : ""}
  <div class="row">
    <div><p class="label">App (390 px, ${esc(o.theme)})</p><img src="${dataUri(o.app)}"></div>
    <div><p class="label">Board ${esc(o.id)}${esc(o.boardNote)}</p><img src="${dataUri(o.board)}"></div>
  </div>`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  return page.screenshot({ fullPage: true });
}

test.beforeAll(async () => {
  test.setTimeout(600_000);
  test.skip(!on, "Set E2E_AUDIT=compare (npm run boards:compare) to build the side-by-side images");
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  audit = await seedAudit(stack!, admin, accountsFor(reachable));
  mkdirSync(outDir, { recursive: true });
});

test.afterAll(async () => {
  await dropAudit(audit);
});

// gaps.json is kept by hand: every shot that says what it needs is listed in it, and nothing else but step failures.
test("gaps.json lists every board the sample data can't show", async () => {
  const listed = gaps.filter((g) => g.reason !== "step").map((g) => g.board).sort();
  expect(listed).toEqual(shots.filter((s) => s.needs).map((s) => s.board).sort());
  for (const b of stepGaps) expect(reachable_ids.has(b), `${b} is listed as a step gap but has no reachable shot`).toBe(true);
});

test("every requested board has a shot that can reach it", () => {
  const unknown = (wanted ?? []).filter((b) => !reachable_ids.has(b));
  expect(unknown, `No reachable shot for ${unknown.join(", ")}: add its path in e2e/audit/shots.ts and its account in e2e/audit/scenarios.ts`).toEqual([]);
});

for (const s of reachable) {
  test(`writes a side-by-side for ${s.board} in light and dark`, async ({ page, baseURL, context }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(4_000);
    const lightBoard = `${boardsDir}/${s.board}.png`;
    expect(existsSync(lightBoard), `${lightBoard} is missing`).toBe(true);
    // An image left from an earlier run must not pass for this one.
    for (const suffix of ["", "-dark"]) rmSync(`${outDir}/${s.board}${suffix}.png`, { force: true });
    const sheet = await context.newPage();
    const notes: string[] = [];
    for (const v of variants) {
      try {
        const err = await openShot(page, baseURL!, audit as Audit, s, v);
        if (err) notes.push(err);
        const stepError = err ?? undefined;
        const app = await shoot(page);
        const darkBoard = `${boardsDir}/DK-${s.board}.png`;
        const useDark = v.theme === "dark" && existsSync(darkBoard);
        const board = readFileSync(useDark ? darkBoard : lightBoard);
        const boardNote = v.theme === "dark" && !useDark ? " (light: the canvas has no dark board for this screen)" : useDark ? " (dark)" : "";
        const image = await compose(sheet, { app, board, id: s.board, title: s.title, theme: v.theme, boardNote, stepError });
        writeFileSync(`${outDir}/${s.board}${v.suffix}.png`, image);
      } finally {
        // Put back what the steps wrote (E6y, E6n), even when a step failed, so the next variant starts the same.
        await afterShot(audit as Audit, s);
      }
    }
    if (notes.length) {
      writeFileSync(`${outDir}/${s.board}.steps.txt`, notes.join("\n"));
      expect(stepGaps.has(s.board), `STEP FAILED on ${s.board}: ${notes.join("; ")}. Fix the step, or list the board in e2e/audit/gaps.json with reason "step".`).toBe(true);
    }
    for (const suffix of ["", "-dark"]) {
      const file = `${outDir}/${s.board}${suffix}.png`;
      expect(existsSync(file), `${s.board} wrote no ${file}`).toBe(true);
      expect(readFileSync(file).readUInt32BE(16), `${file} width`).toBeGreaterThanOrEqual(780);
    }
  });
}

// Runs last (one worker, in file order): every DK board this run covered has its dark side-by-side, with the
// DK board beside the app (Task 13). Unfiltered, that is every DK board in docs/design/boards.
test("every DK board has its dark side-by-side", () => {
  const dark = readdirSync(boardsDir)
    .filter((f) => /^DK-.+\.png$/.test(f))
    .map((f) => f.slice(3, -4));
  const covered = dark.filter((id) => !wanted || wanted.includes(id));
  const noShot = covered.filter((id) => !reachable.some((s) => s.board === id));
  expect(noShot, `No reachable shot for the dark boards of ${noShot.join(", ")}`).toEqual([]);
  const noImage = covered.filter((id) => !existsSync(`${outDir}/${id}-dark.png`));
  expect(noImage, `No compare/<ID>-dark.png for ${noImage.join(", ")}`).toEqual([]);
});
