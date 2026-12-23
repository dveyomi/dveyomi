import { describe, expect, it } from "vitest";
import { checkPaySettings } from "./paySettings";

const base = { schedule: "monthly_date", startDay: 24, anchor: null, nonworking: "before", region: "england-and-wales", overrides: { 12: 20 } };

describe("checkPaySettings (I6, A2p)", () => {
  it("takes a day of the month with its rule, region and months paid on another day", () => {
    expect(checkPaySettings(base)).toEqual(base);
  });
  it("every 4 weeks needs a real payday as its anchor; the others drop the anchor", () => {
    expect(checkPaySettings({ ...base, schedule: "every_4_weeks", anchor: "2026-12-24" })).toMatchObject({ schedule: "every_4_weeks", anchor: "2026-12-24" });
    expect(checkPaySettings({ ...base, schedule: "every_4_weeks", anchor: null })).toBeNull();
    expect(checkPaySettings({ ...base, schedule: "every_4_weeks", anchor: "2026-02-30" })).toBeNull();
    expect(checkPaySettings({ ...base, schedule: "last_working_day", anchor: "2026-12-24" })).toMatchObject({ anchor: null });
  });
  it("no region is allowed (weekends only); an unknown one isn't", () => {
    expect(checkPaySettings({ ...base, region: null })).toMatchObject({ region: null });
    expect(checkPaySettings({ ...base, region: "wales" })).toBeNull();
  });
  it("refuses a day outside 1–31, an unknown schedule or rule, and a bad month or day in the overrides", () => {
    for (const bad of [
      { startDay: 0 },
      { startDay: 32 },
      { startDay: 2.5 },
      { schedule: "weekly" },
      { nonworking: "sometimes" },
      { overrides: { 13: 1 } },
      { overrides: { 12: 40 } },
      { overrides: "x" },
    ])
      expect(checkPaySettings({ ...base, ...bad }), JSON.stringify(bad)).toBeNull();
    expect(checkPaySettings(null)).toBeNull();
  });
});
