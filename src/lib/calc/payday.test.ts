import { describe, expect, it } from "vitest";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";
import { monthlyOn, parseBankHolidays, paydayFor, paydayMove, paySettingsFrom, type PayProfile, type PaySettings } from "./payday";
import { payMonthOf, periodContaining, periodStartingInMonth } from "./periods";

// Review Focus 2 (catch-up plan, 21 Dec): the payday edge cases, against a fixed copy of GOV.UK's
// list (src/test/fixtures), never the network.

const ENGLAND: PaySettings = { ...monthlyOn(24), nonworking: "before", region: "england-and-wales" };
const on = (day: number, extra: Partial<PaySettings> = {}): PaySettings => ({ ...ENGLAND, startDay: day, ...extra });

const profile = (extra: Partial<PayProfile> = {}): PayProfile => ({
  budget_start_day: 24,
  pay_schedule: "monthly_date",
  pay_anchor: null,
  nonworking_rule: "before",
  holiday_region: "england-and-wales",
  currency: "GBP",
  ...extra,
});

describe("paydayFor", () => {
  it("24 Jan 2027 is a Sunday: January's pay comes on Fri 22 Jan", () => {
    expect(paydayFor("2027-01", on(24), BANK_HOLIDAYS)).toBe("2027-01-22");
  });

  it("the budget containing 1 Jan 2027 ends Thu 21 Jan and the next starts Fri 22 Jan", () => {
    expect(periodContaining("2027-01-01", on(24), BANK_HOLIDAYS)).toEqual({ start: "2026-12-24", end: "2027-01-21", nextStart: "2027-01-22" });
    expect(periodContaining("2027-01-22", on(24), BANK_HOLIDAYS).start).toBe("2027-01-22");
  });

  it("a Monday bank holiday after a weekend goes back to the Friday", () => {
    // Mon 31 May 2027 (Spring bank holiday) → Fri 28 May; Mon 30 Aug 2027 (Summer) → Fri 27 Aug.
    expect(paydayFor("2027-05", on(31), BANK_HOLIDAYS)).toBe("2027-05-28");
    expect(paydayFor("2027-08", on(30), BANK_HOLIDAYS)).toBe("2027-08-27");
    // Christmas 2026 (Fri) and Boxing Day's substitute (Mon 28 Dec): the 28th goes back to Thu 24 Dec.
    expect(paydayFor("2026-12", on(28), BANK_HOLIDAYS)).toBe("2026-12-24");
  });

  it("Scotland's 30 Nov (St Andrew's Day) moves; England's doesn't", () => {
    expect(paydayFor("2027-11", on(30, { region: "scotland" }), BANK_HOLIDAYS)).toBe("2027-11-29");
    expect(paydayFor("2027-11", on(30), BANK_HOLIDAYS)).toBe("2027-11-30");
    // 2026: Mon 30 Nov, so Scotland goes back over the weekend to Fri 27 Nov.
    expect(paydayFor("2026-11", on(30, { region: "scotland" }), BANK_HOLIDAYS)).toBe("2026-11-27");
    // Scotland's summer holiday is early August, not England's 30 Aug.
    expect(paydayFor("2027-08", on(30, { region: "scotland" }), BANK_HOLIDAYS)).toBe("2027-08-30");
  });

  it("a TWD budget moves for weekends only, whatever region is stored", () => {
    const twd = paySettingsFrom(profile({ budget_start_day: 25, currency: "TWD" }));
    expect(twd.region).toBeNull();
    // Fri 25 Dec 2026 is Christmas: a £ budget is paid Thu 24, a TWD one on the 25th.
    expect(paydayFor("2026-12", twd, BANK_HOLIDAYS)).toBe("2026-12-25");
    expect(paydayFor("2026-12", paySettingsFrom(profile({ budget_start_day: 25 })), BANK_HOLIDAYS)).toBe("2026-12-24");
    // Weekends still move: Sun 24 Jan 2027 → Fri 22 Jan.
    expect(paydayFor("2027-01", { ...twd, startDay: 24 }, BANK_HOLIDAYS)).toBe("2027-01-22");
  });

  it("every 4 weeks across a year end", () => {
    // From Mon 7 Dec 2026: Mon 4 Jan 2027, then Mon 1 Feb.
    const fourWeekly = on(1, { schedule: "every_4_weeks", anchor: "2026-12-07" });
    expect(paydayFor("2027-01", fourWeekly, BANK_HOLIDAYS)).toBe("2027-01-04");
    expect(periodContaining("2026-12-31", fourWeekly, BANK_HOLIDAYS)).toEqual({ start: "2026-12-07", end: "2027-01-03", nextStart: "2027-01-04" });
    expect(periodContaining("2027-01-04", fourWeekly, BANK_HOLIDAYS)).toEqual({ start: "2027-01-04", end: "2027-01-31", nextStart: "2027-02-01" });
    // In Scotland 4 Jan 2027 is a bank holiday (2 Jan's substitute) after New Year's Day (Fri):
    // the pay comes Thu 31 Dec, so the budget that starts then crosses the year end.
    const scotland = { ...fourWeekly, region: "scotland" as const };
    expect(periodContaining("2027-01-02", scotland, BANK_HOLIDAYS)).toEqual({ start: "2026-12-31", end: "2027-01-31", nextStart: "2027-02-01" });
    // An anchor long ago gives the same dates.
    expect(periodContaining("2027-01-10", { ...fourWeekly, anchor: "2024-01-08" }, BANK_HOLIDAYS).start).toBe("2027-01-04");
  });

  it("every 4 weeks: a month can have two paydays, and paydayFor gives the first", () => {
    // From Fri 1 Jan 2027 (a bank holiday, so Thu 31 Dec): 29 Jan, 26 Feb, 26 Mar (Good Friday → Thu 25), 23 Apr.
    const fourWeekly = on(1, { schedule: "every_4_weeks", anchor: "2027-01-01" });
    expect(paydayFor("2027-01", fourWeekly, BANK_HOLIDAYS)).toBe("2026-12-31");
    expect(paydayFor("2027-03", fourWeekly, BANK_HOLIDAYS)).toBe("2027-03-25");
    expect(periodContaining("2027-01-15", fourWeekly, BANK_HOLIDAYS)).toEqual({ start: "2026-12-31", end: "2027-01-28", nextStart: "2027-01-29" });
  });

  it("the last working day in a month that ends on a Sunday", () => {
    const last = on(1, { schedule: "last_working_day" });
    expect(paydayFor("2027-01", last, BANK_HOLIDAYS)).toBe("2027-01-29");
    expect(paydayFor("2027-02", last, BANK_HOLIDAYS)).toBe("2027-02-26");
    // Whatever the rule says, it never moves into the next month.
    expect(paydayFor("2027-01", { ...last, nonworking: "after" }, BANK_HOLIDAYS)).toBe("2027-01-29");
    // A bank holiday on the last weekday: Mon 31 May 2027 → Fri 28 May.
    expect(paydayFor("2027-05", last, BANK_HOLIDAYS)).toBe("2027-05-28");
    expect(periodContaining("2027-02-10", last, BANK_HOLIDAYS)).toEqual({ start: "2027-01-29", end: "2027-02-25", nextStart: "2027-02-26" });
  });

  it("the working day after, and don't move it", () => {
    expect(paydayFor("2027-01", on(24, { nonworking: "after" }), BANK_HOLIDAYS)).toBe("2027-01-25");
    // Sat 25 Dec 2027 → Mon 27 (holiday) → Tue 28 (holiday) → Wed 29 Dec.
    expect(paydayFor("2027-12", on(25, { nonworking: "after" }), BANK_HOLIDAYS)).toBe("2027-12-29");
    expect(paydayFor("2027-01", on(24, { nonworking: "none" }), BANK_HOLIDAYS)).toBe("2027-01-24");
  });

  it("a payday moved back across a month end starts the budget in the month before", () => {
    // 1 May 2027 is a Saturday: May's pay comes Fri 30 Apr, so April's budget ends Thu 29 Apr.
    expect(periodContaining("2027-04-15", on(1), BANK_HOLIDAYS)).toEqual({ start: "2027-04-01", end: "2027-04-29", nextStart: "2027-04-30" });
    expect(periodContaining("2027-04-30", on(1), BANK_HOLIDAYS)).toEqual({ start: "2027-04-30", end: "2027-05-31", nextStart: "2027-06-01" });
  });

  it("a month paid on a different day, moved like any payday", () => {
    // December paid on the 20th (a Sunday in 2026): Fri 18 Dec. January is the usual 24th → Fri 22 Jan.
    const s = on(24, { overrides: { 12: 20 } });
    expect(paydayFor("2026-12", s, BANK_HOLIDAYS)).toBe("2026-12-18");
    expect(periodContaining("2026-12-25", s, BANK_HOLIDAYS)).toEqual({ start: "2026-12-18", end: "2027-01-21", nextStart: "2027-01-22" });
    // A day past the month's end is its last day.
    expect(paydayFor("2027-02", on(24, { overrides: { 2: 31 }, nonworking: "none" }), BANK_HOLIDAYS)).toBe("2027-02-28");
  });

  it("monthlyOn(day) is today's plain day of the month: nothing moves", () => {
    expect(periodContaining("2027-01-01", monthlyOn(24), BANK_HOLIDAYS)).toEqual({ start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" });
  });
});

describe("paySettingsFrom", () => {
  it("reads the profile and its overrides", () => {
    expect(paySettingsFrom(profile({ holiday_region: "scotland" }), [{ month: 12, day: 20 }])).toEqual({
      schedule: "monthly_date",
      startDay: 24,
      anchor: null,
      nonworking: "before",
      region: "scotland",
      overrides: { 12: 20 },
    });
  });

  it("every 4 weeks without an anchor falls back to the day of the month", () => {
    expect(paySettingsFrom(profile({ pay_schedule: "every_4_weeks" })).schedule).toBe("monthly_date");
  });
});

describe("parseBankHolidays", () => {
  it("reads all three regions of GOV.UK's file", () => {
    expect(BANK_HOLIDAYS.filter((h) => h.region === "scotland").map((h) => h.date)).toContain("2026-11-30");
    expect(new Set(BANK_HOLIDAYS.map((h) => h.region))).toEqual(new Set(["england-and-wales", "scotland", "northern-ireland"]));
  });

  it.each([null, "nope", {}, { "england-and-wales": { events: [] }, scotland: { events: [] }, "northern-ireland": { events: [] } }])(
    "refuses %j",
    (json) => expect(parseBankHolidays(json)).toBeNull(),
  );

  it("refuses a file with a region missing or a bad date", () => {
    const ok = { title: "Christmas Day", date: "2027-12-27" };
    expect(parseBankHolidays({ "england-and-wales": { events: [ok] }, scotland: { events: [ok] } })).toBeNull();
    expect(
      parseBankHolidays({ "england-and-wales": { events: [ok] }, scotland: { events: [ok] }, "northern-ireland": { events: [{ ...ok, date: "27/12/2027" }] } }),
    ).toBeNull();
  });
});

describe("payMonthOf: the month a budget is paid for (the Expenses tab's key for it)", () => {
  it("a budget that starts early, in the month before, is still its pay month's", () => {
    // 1 May 2027 is a Saturday: May's budget starts Fri 30 Apr.
    expect(payMonthOf("2027-04-30", on(1), BANK_HOLIDAYS)).toBe("2027-05");
    expect(periodStartingInMonth("2027-05", on(1), BANK_HOLIDAYS).start).toBe("2027-04-30");
    expect(payMonthOf("2027-04-01", on(1), BANK_HOLIDAYS)).toBe("2027-04");
  });

  it("a budget that starts late, in the month after, is still its pay month's", () => {
    // Sun 31 Jan 2027, the working day after: Mon 1 Feb is January's budget.
    expect(payMonthOf("2027-02-01", on(31, { nonworking: "after" }), BANK_HOLIDAYS)).toBe("2027-01");
    expect(periodStartingInMonth("2027-01", on(31, { nonworking: "after" }), BANK_HOLIDAYS).start).toBe("2027-02-01");
  });

  it("is the start's month when nothing moved, and for every 4 weeks", () => {
    expect(payMonthOf("2026-12-24", on(24), BANK_HOLIDAYS)).toBe("2026-12");
    expect(payMonthOf("2027-01-29", on(1, { schedule: "every_4_weeks", anchor: "2027-01-01" }), BANK_HOLIDAYS)).toBe("2027-01");
  });
});

describe("paydayMove: why a budget starts before its payday (D8m, R122)", () => {
  it("December's pay day, the 20th, is a Sunday: the budget starts Fri 18 Dec", () => {
    expect(paydayMove("2026-12-18", on(20), BANK_HOLIDAYS)).toEqual({ month: "2026-12", day: 20, weekday: 0 });
  });

  it("a bank holiday says which", () => {
    // Mon 28 Dec 2026 is Boxing Day's substitute: the 28th goes back to Thu 24 Dec.
    expect(paydayMove("2026-12-24", on(28), BANK_HOLIDAYS)).toEqual({ month: "2026-12", day: 28, holiday: "Boxing Day" });
  });

  it("nothing when payday didn't move, the rule doesn't move it, or the stored budget starts elsewhere", () => {
    expect(paydayMove("2026-12-24", on(24), BANK_HOLIDAYS)).toBeNull();
    expect(paydayMove("2026-12-20", on(20, { nonworking: "none" }), BANK_HOLIDAYS)).toBeNull();
    // A stored budget always wins (R122): one starting on a day the rule wouldn't give isn't explained.
    expect(paydayMove("2026-12-19", on(20), BANK_HOLIDAYS)).toBeNull();
    expect(paydayMove("2026-12-18", { ...on(20), schedule: "last_working_day" }, BANK_HOLIDAYS)).toBeNull();
  });

  it("a month paid on a different day says that day", () => {
    expect(paydayMove("2027-01-15", on(24, { overrides: { 1: 17 } }), BANK_HOLIDAYS)).toEqual({ month: "2027-01", day: 17, weekday: 0 });
  });
});
