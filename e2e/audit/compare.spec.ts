import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING } from "../session";
import { dropAudit, openShot, seedAudit, type Audit, type Variant } from "./harness";
import { shots } from "./shots";

// The side-by-side: the app at 390px on the left, the board from docs/design/boards on the right, labelled.
//   npm run boards:compare                          every board the sample data can show
//   E2E_BOARDS=D1,B1 npm run boards:compare         just those boards
// Writes compare/<ID>.png (light) and compare/<ID>-dark.png (dark; the board is DK-<ID>.png when the
// canvas has one, else the light board is shown and the label says so). compare/ is git-ignored.
// The boards a shot can't reach yet are listed in e2e/audit/gaps.json.

const on = process.env.E2E_AUDIT === "compare";
const stack = localStack();
const outDir = "compare";
const boardsDir = "docs/design/boards";
let admin: SupabaseClient;
let audit: Partial<Audit> = {};

const wanted = process.env.E2E_BOARDS?.split(",").map((b) => b.trim());
const reachable = shots.filter((s) => !s.needs && (!wanted || wanted.includes(s.board)));

const variants: (Variant & { label: string })[] = [
  { suffix: "", theme: "light", locale: "en-GB", label: "light" },
  { suffix: "-dark", theme: "dark", locale: "en-GB", label: "dark" },
];

const dataUri = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The app screenshot and the board, side by side and labelled: one small page, screenshotted. */
async function compose(page: Page, o: { app: Buffer; board: Buffer; id: string; title: string; theme: string; boardNote: string }): Promise<Buffer> {
  const dark = o.theme === "dark";
  await page.setViewportSize({ width: 828, height: 600 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:16px;background:${dark ? "#1b1b1f" : "#e9e9ee"};color:${dark ? "#f2f2f5" : "#1b1b1f"};font:600 13px/1.4 system-ui,sans-serif}
    h1{margin:0 0 12px;font-size:14px}
    .row{display:grid;grid-template-columns:390px 390px;gap:16px;align-items:start}
    .label{margin:0 0 6px}
    img{display:block;width:390px;height:auto;border:1px solid ${dark ? "#55555e" : "#b9b9c4"}}
  </style>
  <h1>${esc(o.id)} · ${esc(o.title)} · ${esc(o.theme)}</h1>
  <div class="row">
    <div><p class="label">App (390 px, ${esc(o.theme)})</p><img src="${dataUri(o.app)}"></div>
    <div><p class="label">Board ${esc(o.id)}${esc(o.boardNote)}</p><img src="${dataUri(o.board)}"></div>
  </div>`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  return page.screenshot({ fullPage: true });
}

test.beforeAll(async () => {
  test.skip(!on, "Set E2E_AUDIT=compare (npm run boards:compare) to build the side-by-side images");
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  audit = await seedAudit(stack!, admin);
  mkdirSync(outDir, { recursive: true });
});

test.afterAll(async () => {
  await dropAudit(audit);
});

// The gaps list is the shots that say what they need; regenerate it when running everything.
test("gaps.json lists every board the sample data can't show", async () => {
  test.skip(!!wanted, "only when comparing every board");
  const gaps = shots.filter((s) => s.needs).map(({ flow, board, title, needs, route }) => ({ flow, board, title, needs, ...(route ? { route } : {}) }));
  writeFileSync("e2e/audit/gaps.json", JSON.stringify(gaps, null, 2) + "\n");
  expect(gaps.length).toBeGreaterThan(0);
});

for (const s of reachable) {
  test(`writes a side-by-side for ${s.board} in light and dark`, async ({ page, baseURL, context }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(4_000);
    const lightBoard = `${boardsDir}/${s.board}.png`;
    expect(existsSync(lightBoard), `${lightBoard} is missing`).toBe(true);
    const sheet = await context.newPage();
    const notes: string[] = [];
    for (const v of variants) {
      const err = await openShot(page, baseURL!, audit as Audit, s, v);
      if (err) notes.push(err);
      const app = await page.screenshot({ fullPage: true });
      const darkBoard = `${boardsDir}/DK-${s.board}.png`;
      const useDark = v.theme === "dark" && existsSync(darkBoard);
      const board = readFileSync(useDark ? darkBoard : lightBoard);
      const boardNote = v.theme === "dark" && !useDark ? " (light: the canvas has no dark board for this screen)" : useDark ? " (dark)" : "";
      const image = await compose(sheet, { app, board, id: s.board, title: s.title, theme: v.theme, boardNote });
      writeFileSync(`${outDir}/${s.board}${v.suffix}.png`, image);
    }
    if (notes.length) writeFileSync(`${outDir}/${s.board}.steps.txt`, notes.join("\n"));
    for (const suffix of ["", "-dark"]) {
      const file = `${outDir}/${s.board}${suffix}.png`;
      expect(existsSync(file)).toBe(true);
      expect(readFileSync(file).readUInt32BE(16), `${file} width`).toBeGreaterThanOrEqual(780);
    }
  });
}
