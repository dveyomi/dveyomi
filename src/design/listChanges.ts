// Prints every change in docs/changes, newest first (npm run changes). See changes.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { canvasStatus, readChanges } from "./changes";

// Ends quietly when the reader stops early (npm run changes | head).
process.stdout.on("error", (e: NodeJS.ErrnoException) => process.exit(e.code === "EPIPE" ? 0 : 1));
const dir = path.resolve(import.meta.dirname, "../../docs/changes");
const changes = readChanges(dir);
if (process.argv.includes("--canvas")) {
  // One line, for the start of a session: does the canvas need the latest pocket.css?
  const s = canvasStatus(changes);
  console.log(
    !s
      ? "No pocket.css change recorded."
      : s.copy
        ? `Copy docs/design/canvas/pocket.css to the canvas, then update the pocket.css line in docs/changes/${s.file} (it says: ${s.canvas || "nothing"}).`
        : `The canvas has the latest pocket.css (docs/changes/${s.file}: ${s.canvas}). Nothing to do.`,
  );
} else {
  for (const c of changes) console.log(`\n${"=".repeat(72)}\n${readFileSync(path.join(dir, c.file), "utf8").trim()}`);
}
