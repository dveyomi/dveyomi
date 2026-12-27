// Writes docs/design/canvas/pocket.css from the app's tokens (npm run canvas:css). See canvasCss.ts.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildCanvasCss } from "./canvasCss";

const root = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
writeFileSync(path.join(root, "docs/design/canvas/pocket.css"), buildCanvasCss(read("src/design/tokens.css"), read("src/app/globals.css")));
console.log("wrote docs/design/canvas/pocket.css");
