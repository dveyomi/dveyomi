// Converts design canvas boards to use pocket.css (npm run canvas:convert -- <boards folder> <out folder>).
// Reads every Flow-*.dc.html in the folder, skips the ones convert-boards.md says to leave, writes the
// converted boards and report.json (what changed, and every typed value kept) to the out folder.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { convertBoard, LINK } from "./canvasConvert";

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error("usage: npm run canvas:convert -- <boards folder> <out folder>");
const root = path.resolve(import.meta.dirname, "../..");
const css = readFileSync(path.join(root, "docs/design/canvas/pocket.css"), "utf8");
// Every flow board is a phone screen, so each gets data-size="phone" (undoes the 768px step on wide boards).
// Boards left alone: explorations (X-) and desktop. The "NOT EDITABLE YET" copies (Flow-Copy-…) are saved
// pages with ordinary inline styles, so they are converted too.
const SKIP = /^Flow-(X-|Desktop-)/;
mkdirSync(to, { recursive: true });

const report: Record<string, unknown> = {};
for (const name of readdirSync(from).filter((f) => /^Flow-.*\.dc\.html$/.test(f)).sort()) {
  const html = readFileSync(path.join(from, name), "utf8");
  if (SKIP.test(name)) {
    report[name] = "skipped";
    continue;
  }
  if (html.includes(LINK)) {
    report[name] = "already converted";
    continue;
  }
  try {
    const out = convertBoard(css, html, { theme: /^Flow-(Copy-)?DK-/.test(name) ? "dark" : "light", phone: true });
    writeFileSync(path.join(to, name), out.html);
    report[name] = { changed: out.changed, kept: out.kept };
  } catch (e) {
    report[name] = `not converted: ${(e as Error).message}`;
  }
}
writeFileSync(path.join(to, "report.json"), JSON.stringify(report, null, 1));
const done = Object.values(report).filter((r) => typeof r === "object").length;
console.log(`converted ${done} of ${Object.keys(report).length} boards; report in ${path.join(to, "report.json")}`);
