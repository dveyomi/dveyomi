import { describe, expect, it } from "vitest";
import { queryAsPostgres } from "@/db/testClients";
import { budgetContaining, monthlyOn, type PaySettings } from "@/lib/calc";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";

// private.is_payday's edge cases, named (Task 7, deferred from Task 0b). paydayParity.db.test.ts compares
// it with payday.ts on every day of 2026–27; these are the cases that sweep doesn't reach or doesn't
// name: a leap day, years with no stored bank holidays, a payday moved onto the next month's, an empty
// overrides argument, and each region's own holidays. Each expects the dates written out and checks
// payday.ts agrees. Fixed dates: calendar maths only, nothing here checks today.

type Case = { name: string; pay: PaySettings; from: string; to: string; paydays: string[] };

const before = (day: number, region: PaySettings["region"] = null): PaySettings => ({ ...monthlyOn(day), nonworking: "before", region });

const CASES: Case[] = [
  {
    name: "paid on the 29th, 30th or 31st in a leap year's February: Tue 29 Feb 2028",
    pay: before(31),
    from: "2028-02-20",
    to: "2028-03-05",
    paydays: ["2028-02-29"],
  },
  {
    name: "paid on the 30th: 30 Jan 2028 is a Sunday, so Fri 28 Jan; February's is its last day, Tue 29 Feb",
    pay: before(30),
    from: "2028-01-25",
    to: "2028-03-02",
    paydays: ["2028-01-28", "2028-02-29"],
  },
  {
    name: "a year with no stored bank holidays moves for weekends only: Christmas Day 2028 (a Monday) stays",
    pay: before(25, "england-and-wales"),
    from: "2028-12-20",
    to: "2028-12-31",
    paydays: ["2028-12-25"],
  },
  {
    name: "'after' moves Sun 31 Jan 2027 onto February's own payday, Mon 1 Feb: one payday, not two",
    pay: { ...monthlyOn(1), nonworking: "after", overrides: { 1: 31 } },
    from: "2027-01-25",
    to: "2027-02-05",
    paydays: ["2027-02-01"],
  },
  {
    name: "a bank holiday Monday after a weekend goes back to the Thursday when Friday is one too: Easter 2026, England and Wales",
    pay: before(6, "england-and-wales"),
    from: "2026-03-30",
    to: "2026-04-10",
    paydays: ["2026-04-02"],
  },
  {
    name: "Scotland has no Easter Monday: paid on Mon 6 Apr 2026",
    pay: before(6, "scotland"),
    from: "2026-03-30",
    to: "2026-04-10",
    paydays: ["2026-04-06"],
  },
  {
    name: "St Andrew's Day moves a Scottish payday (Mon 30 Nov 2026 → Fri 27 Nov), not an English one",
    pay: before(30, "scotland"),
    from: "2026-11-25",
    to: "2026-12-02",
    paydays: ["2026-11-27"],
  },
  {
    name: "…and in England and Wales Mon 30 Nov 2026 is an ordinary payday",
    pay: before(30, "england-and-wales"),
    from: "2026-11-25",
    to: "2026-12-02",
    paydays: ["2026-11-30"],
  },
  {
    name: "the last working day ignores months paid on another day and 'after': Fri 30 Apr 2027",
    pay: { ...monthlyOn(1), schedule: "last_working_day", nonworking: "after", overrides: { 4: 10 } },
    from: "2027-04-05",
    to: "2027-05-02",
    paydays: ["2027-04-30"],
  },
  {
    name: "every 4 weeks, years before its anchor: still every 28th day (Thu 27 Jan 2022 and Thu 24 Feb 2022)",
    pay: { ...monthlyOn(1), schedule: "every_4_weeks", anchor: "2026-12-24", nonworking: "none" },
    from: "2022-01-01",
    to: "2022-02-28",
    paydays: ["2022-01-27", "2022-02-24"],
  },
  {
    name: "every 4 weeks ignores months paid on another day",
    pay: { ...monthlyOn(1), schedule: "every_4_weeks", anchor: "2026-12-24", nonworking: "before", overrides: { 1: 5 } },
    from: "2027-01-01",
    to: "2027-01-31",
    paydays: ["2027-01-21"],
  },
];

const lit = (v: string | null) => (v === null ? "null" : `'${v}'`);

function sqlPaydays(c: Case, overrides: string): string[] {
  const p = c.pay;
  const rows = queryAsPostgres<{ d: string }>(`
    select d::date::text as d from generate_series('${c.from}'::date, '${c.to}'::date, interval '1 day') d
    where private.is_payday(d::date, ${lit(p.schedule)}, ${p.startDay}, ${p.anchor ? `${lit(p.anchor)}::date` : "null::date"},
                            ${lit(p.nonworking)}, ${lit(p.region)}, ${overrides})
    order by d`);
  return rows.map((r) => r.d);
}

function tsPaydays(c: Case): string[] {
  const holidays = BANK_HOLIDAYS.filter((h) => h.region === c.pay.region);
  const days = new Set<string>();
  for (let d = c.from; d <= c.to; d = new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) {
    const { start, nextStart } = budgetContaining(d, c.pay, holidays);
    for (const x of [start, nextStart]) if (x >= c.from && x <= c.to) days.add(x);
  }
  return [...days].sort();
}

describe("private.is_payday: named edge cases", () => {
  it.each(CASES)("$name", (c) => {
    expect(sqlPaydays(c, `'${JSON.stringify(c.pay.overrides)}'::jsonb`)).toEqual(c.paydays);
    expect(tsPaydays(c)).toEqual(c.paydays);
  });

  it("a null overrides argument is no months paid on another day", () => {
    const c: Case = { name: "", pay: before(24, "england-and-wales"), from: "2026-12-20", to: "2027-01-31", paydays: ["2026-12-24", "2027-01-22"] };
    expect(sqlPaydays(c, "null::jsonb")).toEqual(c.paydays);
  });
});
