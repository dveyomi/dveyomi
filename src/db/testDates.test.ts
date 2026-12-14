import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { datesFrom, pinnedToday, realToday } from "./testDates";
import { queryRows } from "./queryRows";

/**
 * Files that keep fixed calendar dates on purpose. Each one sends the real today to the functions
 * that check it, and uses fixed dates only for calendar maths (budget start days, month ranges).
 */
const CALENDAR_FILES: Record<string, string> = {
  "budgetEdit.db.test.ts": "start-day maths on fixed months; nothing here checks today",
  "imports.db.test.ts": "import_expenses gets NOW, the real today",
  "paging.db.test.ts": "fixed calendar months; nothing here checks today",
};

function dbTests(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? dbTests(join(dir, e.name)) : e.name.endsWith(".db.test.ts") ? [join(dir, e.name)] : [],
  );
}

describe("database tests don't pin today", () => {
  it("spots a fixed today, and a fixed date sent as p_today", () => {
    expect(pinnedToday('const TODAY = "2026-11-21";')).toBe(true);
    expect(pinnedToday('rpc(u, "close_cash", { p_today: "2026-12-11" })')).toBe(true);
    expect(pinnedToday('const at = datesFrom("2026-11-21");\nconst TODAY = at("2026-11-21");')).toBe(false);
    expect(pinnedToday("const TODAY = realToday();")).toBe(false);
  });

  it("no database test pins today (outside the calendar files listed here, each with its reason)", () => {
    const pinned = dbTests(join(process.cwd(), "src"))
      .filter((f) => pinnedToday(readFileSync(f, "utf8")))
      .map((f) => f.split("/").pop()!)
      .filter((name) => !(name in CALENDAR_FILES));
    expect(pinned).toEqual([]);
  });

  it("datesFrom moves dates so the day it was written is today, keeping the gaps", () => {
    const at = datesFrom("2026-11-21");
    expect(at("2026-11-21")).toBe(realToday());
    const gap = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
    expect(gap(at("2026-11-01"), at("2026-11-30"))).toBe(29);
  });
});

describe("queryRows", () => {
  it("reads the rows whether the Supabase CLI answers with a plain list or a wrapped one", () => {
    expect(queryRows('[{"a":1}]')).toEqual([{ a: 1 }]);
    expect(queryRows('{"boundary":"x","rows":[{"a":1}],"warning":"untrusted"}')).toEqual([{ a: 1 }]);
  });
});
