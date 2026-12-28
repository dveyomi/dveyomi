import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BANK_HOLIDAYS } from "./bankHolidays";

// The local database's bank holidays (supabase/seed.sql) are the recorded copy of GOV.UK's list.
describe("supabase/seed.sql", () => {
  it("seeds exactly the recorded bank holidays", () => {
    const sql = readFileSync(path.resolve(import.meta.dirname, "../../supabase/seed.sql"), "utf8");
    const rows = [...sql.matchAll(/^\s*\('([a-z-]+)', '(\d{4}-\d{2}-\d{2})', '((?:[^']|'')*)'\),?$/gm)].map((m) => ({
      region: m[1],
      date: m[2],
      title: m[3].replaceAll("''", "'"),
    }));
    expect(rows).toEqual(BANK_HOLIDAYS);
  });
});
