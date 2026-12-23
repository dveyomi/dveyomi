import { describe, expect, it } from "vitest";
import { queryAsPostgres } from "@/db/testClients";
import { addDays, budgetContaining, monthlyOn, type HolidayRegion, type NonworkingRule, type PaySchedule, type PaySettings } from "@/lib/calc";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";

// The database checks a first budget's start (complete_onboarding, 0033) and the next budget's end
// (edit_targets, 0034) with private.is_payday, a copy in SQL of src/lib/calc/payday.ts. If the two
// ever disagree, onboarding or editing the next budget is refused. This compares them on every day
// of 2026 and 2027 (the recorded bank holidays' years, a year end for every 4 weeks) for every
// schedule, rule and region, with and without months paid on another day. Fixed dates: calendar
// maths only, nothing here checks today.

const FROM = "2026-01-01";
const TO = "2027-12-31";
const RULES: NonworkingRule[] = ["before", "after", "none"];
const REGIONS: (HolidayRegion | null)[] = ["england-and-wales", "scotland", "northern-ireland", null];
const OVERRIDES: Record<number, number>[] = [{}, { 1: 5, 2: 31, 5: 3, 12: 20 }];

function cases(): PaySettings[] {
  const out: PaySettings[] = [];
  for (const nonworking of RULES)
    for (const region of REGIONS)
      for (const overrides of OVERRIDES) {
        for (const day of [1, 15, 24, 28, 29, 30, 31]) out.push({ ...monthlyOn(day), nonworking, region, overrides });
        out.push({ ...monthlyOn(1), schedule: "last_working_day", nonworking, region, overrides });
        for (const anchor of ["2026-12-07", "2026-01-30", "2025-12-29"])
          out.push({ ...monthlyOn(1), schedule: "every_4_weeks" as PaySchedule, anchor, nonworking, region, overrides });
      }
  return out;
}

/** The paydays from FROM to TO as payday.ts works them out: every budget's start. */
function tsPaydays(pay: PaySettings): string[] {
  const holidays = BANK_HOLIDAYS.filter((h) => h.region === pay.region);
  const days = new Set<string>();
  for (let d = FROM; d <= TO; d = addDays(d, 1)) days.add(budgetContaining(d, pay, holidays).start);
  return [...days].filter((d) => d >= FROM && d <= TO).sort();
}

const lit = (v: string | number | null) => (v === null ? "null" : typeof v === "number" ? String(v) : `'${v}'`);

describe("private.is_payday agrees with payday.ts", () => {
  it("on every day of 2026–2027, for every schedule, rule, region and month paid on another day", () => {
    const all = cases();
    const values = all
      .map(
        (p, i) =>
          `(${i}, ${lit(p.schedule)}, ${p.startDay}, ${p.anchor ? `${lit(p.anchor)}::date` : "null::date"}, ${lit(p.nonworking)}, ${lit(p.region)}, '${JSON.stringify(p.overrides)}'::jsonb)`,
      )
      .join(",\n");
    const rows = queryAsPostgres<{ i: number; days: string[] | null }>(`
      with c (i, schedule, start_day, anchor, rule, region, overrides) as (values ${values})
      select c.i, (select array_agg(d::date::text order by d) from generate_series('${FROM}'::date, '${TO}'::date, interval '1 day') d
                   where private.is_payday(d::date, c.schedule, c.start_day, c.anchor, c.rule, c.region, c.overrides)) as days
      from c order by c.i`);
    expect(rows).toHaveLength(all.length);
    // Not a vacuous comparison: about two years of paydays each (one can move out of the range at either end).
    expect(rows.filter((r) => (r.days?.length ?? 0) < 22)).toEqual([]);
    const differences = rows.flatMap((r) => {
      const want = tsPaydays(all[r.i]);
      const got = r.days ?? [];
      return JSON.stringify(want) === JSON.stringify(got) ? [] : [{ settings: all[r.i], onlyTs: want.filter((d) => !got.includes(d)), onlySql: got.filter((d) => !want.includes(d)) }];
    });
    expect(differences).toEqual([]);
  });
});
