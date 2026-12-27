// Prints every change in docs/changes, newest first (npm run changes). See changes.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { readChanges } from "./changes";

// Ends quietly when the reader stops early (npm run changes | head).
process.stdout.on("error", (e: NodeJS.ErrnoException) => process.exit(e.code === "EPIPE" ? 0 : 1));
const dir = path.resolve(import.meta.dirname, "../../docs/changes");
for (const c of readChanges(dir)) {
  console.log(`\n${"=".repeat(72)}\n${readFileSync(path.join(dir, c.file), "utf8").trim()}`);
}
