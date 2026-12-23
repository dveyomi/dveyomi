import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "./dates";
import { monthlyOn, type PaySettings } from "./payday";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";
import { budgetPeriodContaining, budgetPeriodInMonth, daysLeft, periodContaining, periodStartingOn, previousPeriod, startDayLabel, type Paydays, type StoredPeriod } from "./periods";

describe("periodContaining", () => {
  it("start day 25", () => {
    expect(periodContaining("2026-11-21", monthlyOn(25), [])).toEqual({
      start: "2026-10-25",
      end: "2026-11-24",
      nextStart: "2026-11-25",
    });
    expect(periodContaining("2026-11-25", monthlyOn(25), []).start).toBe("2026-11-25");
  });

  it("start day 31 clamps to the last day of short months", () => {
    const p = periodContaining("2027-02-15", monthlyOn(31), []);
    expect(p.start).toBe("2027-01-31");
    expect(p.nextStart).toBe("2027-02-28");
    expect(p.end).toBe("2027-02-27");
    const q = periodContaining("2027-02-28", monthlyOn(31), []);
    expect(q.start).toBe("2027-02-28");
    expect(q.nextStart).toBe("2027-03-31");
  });

  it("start day 30 in a leap year", () => {
    expect(periodContaining("2028-02-10", monthlyOn(30), []).nextStart).toBe("2028-02-29");
    expect(periodContaining("2028-02-29", monthlyOn(30), []).start).toBe("2028-02-29");
  });

  it("start day 1 is the calendar month", () => {
    expect(periodContaining("2026-12-31", monthlyOn(1), [])).toEqual({
      start: "2026-12-01",
      end: "2026-12-31",
      nextStart: "2027-01-01",
    });
  });

  it("crosses the year boundary", () => {
    const p = periodContaining("2027-01-05", monthlyOn(25), []);
    expect(p.start).toBe("2026-12-25");
    expect(p.nextStart).toBe("2027-01-25");
  });
});

describe("daysLeft", () => {
  it("counts today, minimum 1", () => {
    const p = periodContaining("2026-11-21", monthlyOn(25), []);
    expect(daysLeft(p, "2026-11-21")).toBe(4);
    expect(daysLeft(p, "2026-11-24")).toBe(1);
    expect(daysLeft(p, "2026-10-25")).toBe(31);
  });
});

describe("previousPeriod", () => {
  it("steps back one period", () => {
    const p = periodContaining("2026-11-25", monthlyOn(25), []);
    const prev = previousPeriod(p, monthlyOn(25), []);
    expect(prev.start).toBe("2026-10-25");
    expect(prev.nextStart).toBe("2026-11-25");
  });

  it("handles clamped starts", () => {
    const p = periodContaining("2027-03-31", monthlyOn(31), []);
    expect(previousPeriod(p, monthlyOn(31), [])).toEqual({
      start: "2027-02-28",
      end: "2027-03-30",
      nextStart: "2027-03-31",
    });
  });
});

describe("every date in exactly one period", () => {
  for (const startDay of [1, 25, 29, 30, 31]) {
    for (const [from, to] of [["2027-01-01", "2027-12-31"], ["2028-01-01", "2028-12-31"]]) {
      it(`start day ${startDay}, ${from.slice(0, 4)}`, () => {
        const n = daysBetween(from, to);
        let prev = periodContaining(from, monthlyOn(startDay), []);
        for (let i = 0; i <= n; i++) {
          const d = addDays(from, i);
          const p = periodContaining(d, monthlyOn(startDay), []);
          expect(p.start <= d && d <= p.end).toBe(true);
          expect(p.nextStart).toBe(addDays(p.end, 1));
          if (p.start !== prev.start) {
            expect(p.start).toBe(prev.nextStart);
            expect(prev.end).toBe(addDays(p.start, -1));
          }
          prev = p;
        }
      });
    }
  }
});

describe("every date in exactly one period, whatever the pay settings", () => {
  const settings: [string, PaySettings][] = [
    ["the 24th, day before, England", { ...monthlyOn(24), nonworking: "before", region: "england-and-wales" }],
    ["the 1st, day before, Scotland", { ...monthlyOn(1), nonworking: "before", region: "scotland" }],
    ["the 31st, day after, Northern Ireland", { ...monthlyOn(31), nonworking: "after", region: "northern-ireland" }],
    ["the 28th, day after, December on the 20th", { ...monthlyOn(28), nonworking: "after", region: "england-and-wales", overrides: { 12: 20 } }],
    ["last working day", { ...monthlyOn(1), schedule: "last_working_day", region: "england-and-wales" }],
    ["every 4 weeks, day before", { ...monthlyOn(1), schedule: "every_4_weeks", anchor: "2026-12-07", nonworking: "before", region: "scotland" }],
  ];
  it.each(settings)("%s, 2026–2027", (_, pay) => {
    let prev = periodContaining("2026-01-01", pay, BANK_HOLIDAYS);
    for (let d = "2026-01-01"; d <= "2027-12-31"; d = addDays(d, 1)) {
      const p = periodContaining(d, pay, BANK_HOLIDAYS);
      expect(p.start <= d && d <= p.end).toBe(true);
      // A month paid early makes the next budget longer (20 Dec to 27 Jan), never more than about 6 weeks.
      expect(daysBetween(p.start, p.end)).toBeLessThan(42);
      if (p.start !== prev.start) expect(p.start).toBe(prev.nextStart);
      prev = p;
    }
  });
});

describe("periodStartingOn", () => {
  it("runs from the given date to the day before the start day comes round", () => {
    // After moving from the 1st to the 15th, the next budget starts 1 Dec and ends 14 Dec.
    expect(periodStartingOn("2026-12-01", monthlyOn(15), [])).toEqual({ start: "2026-12-01", end: "2026-12-14", nextStart: "2026-12-15" });
  });

  it("is a whole period when the date is itself a start day", () => {
    expect(periodStartingOn("2026-12-01", monthlyOn(1), [])).toEqual(periodContaining("2026-12-01", monthlyOn(1), []));
    expect(periodStartingOn("2026-12-15", monthlyOn(15), [])).toEqual({ start: "2026-12-15", end: "2027-01-14", nextStart: "2027-01-15" });
  });

  it("starting the day after a start day runs to the next one", () => {
    expect(periodStartingOn("2026-12-02", monthlyOn(1), [])).toEqual({ start: "2026-12-02", end: "2026-12-31", nextStart: "2027-01-01" });
  });

  it("clamps start day 31 in February", () => {
    expect(periodStartingOn("2027-02-01", monthlyOn(31), [])).toEqual({ start: "2027-02-01", end: "2027-02-27", nextStart: "2027-02-28" });
  });
});

describe("startDayLabel", () => {
  it("is 'First day of the month' for 1 and an ordinal otherwise", () => {
    expect(startDayLabel(1)).toBe("First day of the month");
    expect([2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(startDayLabel)).toEqual([
      "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "31st",
    ]);
  });
});

// David, 21 Dec: every profile gets 'before' at release, and a stored budget is never contradicted.
// A budget stored under the old rule keeps its dates; the new rule applies from the next one.
describe("budgetPeriodContaining: a stored budget wins", () => {
  const before = (day: number): PaySettings => ({ ...monthlyOn(day), nonworking: "before", region: "england-and-wales" });
  const ew = BANK_HOLIDAYS.filter((h) => h.region === "england-and-wales");
  const paydays = (day: number, stored: Paydays["stored"]): Paydays => ({ pay: before(day), holidays: ew, stored });

  it("paid on the 20th, stored from Sun 20 Dec 2026: read on 21 Dec it keeps its stored dates", () => {
    // The new rule alone would start it on Fri 18 Dec.
    expect(periodContaining("2026-12-21", before(20), ew).start).toBe("2026-12-18");
    const p = paydays(20, [{ start: "2026-12-20", end: "2027-01-19" }]);
    const current = budgetPeriodContaining("2026-12-21", p);
    expect(current).toEqual({ start: "2026-12-20", end: "2027-01-19", nextStart: "2027-01-20" });
    // The next one starts on the new rule's date: Wed 20 Jan 2027 doesn't move; 20 Feb is a Saturday.
    expect(budgetPeriodContaining(current.nextStart, p)).toEqual({ start: "2027-01-20", end: "2027-02-18", nextStart: "2027-02-19" });
  });

  it("paid on the 24th: the budget after one stored to Wed 23 Dec runs 24 Dec to Thu 21 Jan 2027", () => {
    const p = paydays(24, [{ start: "2026-11-24", end: "2026-12-23" }]);
    const current = budgetPeriodContaining("2026-12-22", p);
    expect(current.end).toBe("2026-12-23");
    // Sun 24 Jan 2027 moves to Fri 22 Jan.
    expect(budgetPeriodContaining(current.nextStart, p)).toEqual({ start: "2026-12-24", end: "2027-01-21", nextStart: "2027-01-22" });
  });

  it("a computed budget never overlaps a stored one: it starts the day after the stored one ends", () => {
    // Stored under the old rule to Sat 23 Jan; the new rule's payday is Fri 22 Jan.
    const p = paydays(24, [{ start: "2026-12-24", end: "2027-01-23" }]);
    expect(budgetPeriodContaining("2027-01-24", p)).toEqual({ start: "2027-01-24", end: "2027-02-23", nextStart: "2027-02-24" });
    // And one before a stored budget ends the day before it starts.
    expect(budgetPeriodContaining("2026-12-22", p)).toEqual({ start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" });
    const q = paydays(20, [{ start: "2026-12-20", end: "2027-01-19" }]);
    // With nothing stored before it, the stored budget takes the place of the rule's nearest payday
    // (Fri 18 Dec), so 18 and 19 Dec end the budget before: 20 Nov to 19 Dec, not a two-day sliver.
    expect(budgetPeriodContaining("2026-12-19", q)).toEqual({ start: "2026-11-20", end: "2026-12-19", nextStart: "2026-12-20" });
    expect(budgetPeriodContaining("2026-11-25", q)).toEqual({ start: "2026-11-20", end: "2026-12-19", nextStart: "2026-12-20" });
  });

  it("with nothing stored it is periodContaining", () => {
    for (const d of ["2026-12-21", "2027-01-22", "2027-05-01"]) {
      expect(budgetPeriodContaining(d, paydays(24, []))).toEqual(periodContaining(d, before(24), ew));
    }
  });
});

describe("budgetPeriodInMonth: a stored budget wins", () => {
  const p: Paydays = {
    pay: { ...monthlyOn(20), nonworking: "before", region: "england-and-wales" },
    holidays: BANK_HOLIDAYS.filter((h) => h.region === "england-and-wales"),
    stored: [
      { start: "2026-11-20", end: "2026-12-19" },
      { start: "2026-12-20", end: "2027-01-19" },
    ],
  };

  it("December is the stored budget from Sun 20 Dec, not the new rule's Fri 18 Dec", () => {
    expect(budgetPeriodInMonth("2026-12", p)).toEqual({ start: "2026-12-20", end: "2027-01-19", nextStart: "2027-01-20" });
    expect(budgetPeriodInMonth("2026-11", p).end).toBe("2026-12-19");
  });

  it("a month with nothing stored follows the new rule", () => {
    // 20 Feb 2027 is a Saturday: February's budget starts Fri 19 Feb.
    expect(budgetPeriodInMonth("2027-02", p)).toEqual({ start: "2027-02-19", end: "2027-03-18", nextStart: "2027-03-19" });
    expect(budgetPeriodInMonth("2027-01", p).start).toBe("2027-01-20");
  });

  it("a budget stored under the new rule that starts the month before is still its pay month's", () => {
    // Paid on the 1st, 1 May 2027 a Saturday: May's budget starts Fri 30 Apr.
    const q: Paydays = { pay: { ...monthlyOn(1), nonworking: "before", region: "england-and-wales" }, holidays: p.holidays, stored: [{ start: "2027-04-30", end: "2027-05-31" }] };
    expect(budgetPeriodInMonth("2027-05", q).start).toBe("2027-04-30");
    expect(budgetPeriodInMonth("2027-04", q).end).toBe("2027-04-29");
  });
});

// Review, fix round 1: a computed budget never overlaps a stored one, even when the stored one starts
// on the computed start (an override or 'after' pushes the next payday later than the stored end).
describe("budgetPeriodContaining never overlaps a stored budget", () => {
  const ew = BANK_HOLIDAYS.filter((h) => h.region === "england-and-wales");

  // Task 7 (deferred from Task 0b): a payday that comes later than the stored budget's end once left
  // a sliver budget between them (1–4 Jan, 24 Jan alone), which renew_period then gave a whole income.
  // A stored budget takes the place of the payday nearest its start, so the days after it until the
  // late payday join the next budget instead: one budget per pay.
  it("paid on the 1st, January on the 5th, December stored: 2 Jan is in 1–31 Jan, not a 1–4 Jan sliver", () => {
    const p: Paydays = { pay: { ...monthlyOn(1), overrides: { 1: 5 } }, holidays: [], stored: [{ start: "2026-12-01", end: "2026-12-31" }] };
    expect(budgetPeriodContaining("2027-01-02", p)).toEqual({ start: "2027-01-01", end: "2027-01-31", nextStart: "2027-02-01" });
    expect(budgetPeriodContaining("2027-01-05", p)).toEqual({ start: "2027-01-01", end: "2027-01-31", nextStart: "2027-02-01" });
  });

  it("paid on the 24th with 'after', stored 24 Dec – 23 Jan: 24 Jan starts the budget to 23 Feb, not a one-day one", () => {
    const p: Paydays = {
      pay: { ...monthlyOn(24), nonworking: "after", region: "england-and-wales" },
      holidays: ew,
      stored: [{ start: "2026-12-24", end: "2027-01-23" }],
    };
    expect(budgetPeriodContaining("2027-01-24", p)).toEqual({ start: "2027-01-24", end: "2027-02-23", nextStart: "2027-02-24" });
  });

  // R120's first budget starts today, between paydays, so it never starts on one: it stands in for the
  // payday before it (Task 7 fix round 1, the reviewer's case).
  it("R120: first budget 30 Dec – Thu 21 Jan (paid on the 24th, 'before'), then 'after': 22 Jan is in 22 Jan – 23 Feb, not a 22–24 Jan sliver", () => {
    const p: Paydays = {
      pay: { ...monthlyOn(24), nonworking: "after", region: "england-and-wales" },
      holidays: ew,
      stored: [{ start: "2026-12-30", end: "2027-01-21" }],
    };
    // Sun 24 Jan 2027 moves to Mon 25 Jan with 'after'.
    expect(periodContaining("2027-01-22", p.pay, ew).nextStart).toBe("2027-01-25");
    for (const day of ["2027-01-22", "2027-01-24", "2027-01-25", "2027-02-23"]) {
      expect(budgetPeriodContaining(day, p), day).toEqual({ start: "2027-01-22", end: "2027-02-23", nextStart: "2027-02-24" });
    }
  });

  it("R120: a first budget 30 Dec – 21 Jan with January moved to the 28th joins 22 Jan to the budget paid on the 28th", () => {
    const p: Paydays = {
      pay: { ...monthlyOn(24), nonworking: "before", region: "england-and-wales", overrides: { 1: 28 } },
      holidays: ew,
      stored: [{ start: "2026-12-30", end: "2027-01-21" }],
    };
    expect(budgetPeriodContaining("2027-01-22", p)).toEqual({ start: "2027-01-22", end: "2027-02-23", nextStart: "2027-02-24" });
  });

  it("a stored budget not on a payday with a payday inside it keeps the old rule: the days after it are their own budget", () => {
    // Made under the 20th, now paid on the 24th: 24 Dec falls inside 20 Dec – 19 Jan.
    const p: Paydays = { pay: monthlyOn(24), holidays: [], stored: [{ start: "2026-12-20", end: "2027-01-19" }] };
    expect(budgetPeriodContaining("2027-01-20", p)).toEqual({ start: "2027-01-20", end: "2027-01-23", nextStart: "2027-01-24" });
  });

  it("paid on the 24th, December on the 30th added after 24 Nov – 23 Dec was stored: the next budget runs 24 Dec – Thu 21 Jan", () => {
    const p: Paydays = {
      pay: { ...monthlyOn(24), nonworking: "before", region: "england-and-wales", overrides: { 12: 30 } },
      holidays: ew,
      stored: [{ start: "2026-11-24", end: "2026-12-23" }],
    };
    // The rule alone: November's budget runs to 29 Dec, December's from Wed 30 Dec.
    expect(periodContaining("2026-12-24", p.pay, ew)).toEqual({ start: "2026-11-24", end: "2026-12-29", nextStart: "2026-12-30" });
    // Sun 24 Jan 2027 moves to Fri 22 Jan.
    for (const day of ["2026-12-24", "2026-12-29", "2026-12-30", "2027-01-21"]) {
      expect(budgetPeriodContaining(day, p), day).toEqual({ start: "2026-12-24", end: "2027-01-21", nextStart: "2027-01-22" });
    }
  });

  it("an earlier payday still starts the next budget the day after the stored one, to the day before the payday after", () => {
    // Paid on the 20th from now on: December's pay (Sun 20 → Fri 18 Dec) came while 24 Nov – 23 Dec ran.
    const p: Paydays = { pay: { ...monthlyOn(20), nonworking: "before", region: "england-and-wales" }, holidays: ew, stored: [{ start: "2026-11-24", end: "2026-12-23" }] };
    expect(budgetPeriodContaining("2026-12-24", p)).toEqual({ start: "2026-12-24", end: "2027-01-19", nextStart: "2027-01-20" });
  });

  it("the month before the first stored budget runs to the day before it (Expenses' ‹ and last budget)", () => {
    const p: Paydays = { pay: { ...monthlyOn(20), nonworking: "before", region: "england-and-wales" }, holidays: ew, stored: [{ start: "2026-12-20", end: "2027-01-19" }] };
    expect(budgetPeriodInMonth("2026-11", p)).toEqual({ start: "2026-11-20", end: "2026-12-19", nextStart: "2026-12-20" });
  });

  // A small seeded generator, so a failure names its case and repeats.
  function random(seed: number) {
    let x = seed;
    return (n: number) => {
      x = (x * 1103515245 + 12345) % 2147483648;
      return x % n;
    };
  }
  const RULES = ["before", "after", "none"] as const;
  const REGIONS = ["england-and-wales", "scotland", "northern-ireland", null] as const;
  function settings(r: (n: number) => number): PaySettings {
    const schedule = (["monthly_date", "last_working_day", "every_4_weeks"] as const)[r(3)];
    const overrides: Record<number, number> = {};
    if (r(2)) overrides[1 + r(12)] = 1 + r(31);
    return {
      ...monthlyOn(1 + r(31)),
      schedule,
      anchor: schedule === "every_4_weeks" ? addDays("2026-01-01", r(60)) : null,
      nonworking: RULES[r(3)],
      region: REGIONS[r(4)],
      overrides,
    };
  }

  it.each(Array.from({ length: 60 }, (_, i) => i + 1))("case %i: tiles the calendar around the stored budgets", (seed) => {
    const r = random(seed);
    const pay = settings(r);
    // Stored budgets made under other settings (the old rule, an older start day), with gaps.
    const old = settings(r);
    const stored: StoredPeriod[] = [];
    let d = addDays("2026-02-01", r(40));
    while (d < "2027-10-01") {
      const p = periodStartingOn(d, old, BANK_HOLIDAYS);
      if (r(3)) stored.push({ start: p.start, end: p.end });
      d = r(4) ? p.nextStart : addDays(p.nextStart, 20 + r(60));
    }
    const paydays: Paydays = { pay, holidays: BANK_HOLIDAYS.filter((h) => h.region === pay.region), stored };
    for (let day = "2026-01-01"; day <= "2027-12-31"; day = addDays(day, 1)) {
      const p = budgetPeriodContaining(day, paydays);
      expect(p.start <= day && day <= p.end, `${day} in ${p.start}–${p.end}`).toBe(true);
      const own = stored.find((s) => s.start === p.start && s.end === p.end);
      if (!own) {
        for (const s of stored) expect(s.end < p.start || s.start > p.end, `${p.start}–${p.end} overlaps ${s.start}–${s.end}`).toBe(true);
      }
      // Every day of a budget gives that budget: they tile.
      expect(budgetPeriodContaining(p.end, paydays)).toEqual(p);
      expect(budgetPeriodContaining(p.start, paydays)).toEqual(p);
    }
  });
});
