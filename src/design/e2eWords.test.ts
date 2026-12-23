import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { enGB, zhTW } from "@/i18n/messages";

// e2e steps find what to tap by role, or by the active locale's own messages (enGB.x.y, or words(page).m in
// e2e/audit/say.ts), never by a copy of the words typed into the spec: a copied English label goes stale the
// day the string changes, isn't on the Chinese screen, and a /English|中文/ pair only covers two languages by
// hand (Task 13 fixed the contrast audit this way; Task 14 the rest). Names that are the seed's own data
// ("Taiwan trip", "Flights") are fine: they're not app wording.
const E2E = path.resolve(import.meta.dirname, "..", "..", "e2e");

function specs(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? specs(p) : /\.ts$/.test(f) ? [p] : [];
  });
}

function leaves(o: unknown, out: Set<string>) {
  if (typeof o === "string") out.add(o);
  else if (o && typeof o === "object") for (const v of Object.values(o)) leaves(v, out);
}
// The sample data's own names, which happen to match a default category, a suggestion or a fund idea.
const SEED_DATA = new Set(["Grocery", "Housing", "Eating out & Socialising", "Emergency savings", "Netflix", "Council tax"]);
const wording = new Set<string>();
leaves(enGB, wording);
leaves(zhTW, wording);

// The text a locator is given: getByRole(..., { name: … }), getByText(…), getByPlaceholder(…), getByLabel(…), hasText: ….
const LOCATOR = /(?:getByRole\(\s*"[a-z]+"\s*,\s*\{[^}]*?\bname:\s*|getBy(?:Text|Placeholder|Label|Title)\(\s*|hasText:\s*)("(?:[^"\\]|\\.)*"|\/(?:[^/\\\n]|\\.)+\/[a-z]*)/g;

/** The plain words in a regex source: its alternatives, without anchors, groups or escapes. */
function wordsOf(literal: string): string[] {
  if (literal.startsWith('"')) return [JSON.parse(literal) as string];
  const body = literal.slice(1, literal.lastIndexOf("/"));
  return body
    .replace(/^\^?\(\?:|^\^?\(|\)\$?$/g, "")
    .split("|")
    .map((alt) => alt.replace(/^\^|\$$/g, "").replace(/\\(.)/g, "$1"));
}

export function copiedWords(source: string): string[] {
  const found: string[] = [];
  for (const m of source.matchAll(LOCATOR)) {
    const literal = m[1];
    if (/[\u4e00-\u9fff]/.test(literal) || wordsOf(literal).some((w) => wording.has(w) && !SEED_DATA.has(w))) found.push(literal);
  }
  return found;
}

describe("e2e steps use the app's own messages, not copied words", () => {
  it("the check finds copied wording, and lets seed data through", () => {
    expect(copiedWords(`page.getByRole("button", { name: "Add money" })`)).toEqual(['"Add money"']);
    expect(copiedWords(`p.getByRole("textbox", { name: /Name|名稱/ })`)).toEqual(["/Name|名稱/"]);
    expect(copiedWords(`p.getByRole("button", { name: /^(Continue|繼續)$/ })`)).toEqual(["/^(Continue|繼續)$/"]);
    expect(copiedWords(`page.getByText("Money in and out")`)).toEqual(['"Money in and out"']);
    expect(copiedWords(`page.getByRole("link", { name: /Taiwan trip/ })`)).toEqual([]);
    expect(copiedWords(`page.getByRole("button", { name: "Grocery", pressed: true })`)).toEqual([]);
    expect(copiedWords(`page.getByRole("button", { name: rx(m.saving.addMoney) })`)).toEqual([]);
  });

  it("no spec or audit step finds a screen's wording by a copy of it", () => {
    const offenders = specs(E2E).flatMap((f) =>
      readFileSync(f, "utf8")
        .split("\n")
        .flatMap((line, i) => copiedWords(line).map((w) => `${path.relative(E2E, f)}:${i + 1} ${w}`)),
    );
    expect(offenders).toEqual([]);
  });
});
