// The change log: docs/changes holds one file per change, so two pull requests never edit the same file.
// See docs/changes/README.md. `npm run changes` prints them newest first (listChanges.ts).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const TOUCHED = ["App", "Canvas", "pocket.css", "Database", "Docs", "Code"] as const;
const PARTS = ["Date", "Touched", "Pull request", "What", "Why"] as const;
const NAME = /^(\d{4}-\d{2}-\d{2})-[a-z0-9-]+\.md$/;

type Change = {
  file: string;
  title: string;
  date: string;
  touched: string[];
  /** The highest pull request number on its Pull request line (0 for none): orders changes on the same day. */
  pr: number;
  /** The pocket.css fingerprint (first 12 of its SHA-256), when the change touched it. */
  fingerprint?: string;
  /** What its pocket.css line says about the canvas copy: "updated, version …" or "not yet". */
  canvas?: string;
  problems: string[];
};

const line = (text: string, part: string) => text.match(new RegExp(`^- \\*\\*${part}:\\*\\* (.+)$`, "m"))?.[1]?.trim();

function pocketProblems(touched: string[], pocket: string | undefined): string[] {
  if (!touched.includes("pocket.css")) return [];
  if (pocket && /^`[0-9a-f]{12}` · Canvas: \S/.test(pocket)) return [];
  return ["Touched has pocket.css but there's no pocket.css line with its fingerprint and the canvas version"];
}

/** Reads one change file and lists what's wrong with it, in the order a person would fix it. */
export function parseChange(file: string, text: string): Change {
  const nameDate = file.match(NAME)?.[1];
  const date = line(text, "Date") ?? "";
  const touched = (line(text, "Touched") ?? "").split("·").map((t) => t.trim()).filter(Boolean);
  const pocket = line(text, "pocket\\.css");
  const problems = [
    ...(nameDate ? [] : ["the name doesn't start with a date (YYYY-MM-DD-topic.md)"]),
    ...(date === (nameDate ?? file.slice(0, 10)) ? [] : ["Date isn't the name's date"]),
    ...PARTS.filter((p) => !line(text, p)).map((p) => `no ${p} line`),
    ...touched.filter((t) => !(TOUCHED as readonly string[]).includes(t)).map((t) => `Touched has "${t}"; use ${TOUCHED.slice(0, -1).join(", ")} or ${TOUCHED.at(-1)}`),
    ...pocketProblems(touched, pocket),
  ];
  const fingerprint = pocket?.match(/^`([0-9a-f]{12})`/)?.[1];
  const pr = Math.max(0, ...[...(line(text, "Pull request") ?? "").matchAll(/#(\d+)/g)].map((m) => Number(m[1])));
  const title = text.match(/^# (.+)$/m)?.[1]?.trim() ?? "";
  const canvas = pocket?.match(/ · Canvas: (.+)$/)?.[1]?.trim();
  return { file, title, date, touched, pr, ...(fingerprint ? { fingerprint } : {}), ...(canvas ? { canvas } : {}), problems };
}

/** Every change in the folder, newest first (same day: highest pull request first, then by file name). */
export function readChanges(dir: string): Change[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .map((f) => parseChange(f, readFileSync(path.join(dir, f), "utf8")))
    .sort((a, b) => b.date.localeCompare(a.date) || b.pr - a.pr || b.file.localeCompare(a.file));
}

/**
 * Where the canvas copy of pocket.css stands, from the newest change that touched it (changes newest
 * first). `copy` is true when that change says the file isn't on the canvas yet. A session reads this
 * instead of opening the canvas (npm run changes -- --canvas).
 */
export function canvasStatus(changes: Change[]): { file: string; canvas: string; copy: boolean } | undefined {
  const newest = changes.find((c) => c.touched.includes("pocket.css"));
  if (!newest) return undefined;
  const canvas = newest.canvas ?? "";
  return { file: newest.file, canvas, copy: !canvas.startsWith("updated") };
}
