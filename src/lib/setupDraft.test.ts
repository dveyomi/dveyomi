import { beforeEach, describe, expect, it } from "vitest";
import { clearSetupDraft, readSetupDraft, SETUP_DRAFT_KEY, SETUP_DRAFT_VERSION, storeSetupDraft, type SetupDraft } from "./setupDraft";

const good: SetupDraft = {
  step: 2,
  pay: { schedule: "monthly_date", startDay: 24, anchor: null },
  currency: "EUR",
  incomeText: "2,000",
  ticked: ["Grocery", "own:Pets"],
  own: [{ name: "Pets", kind: "want" }],
  idea: 1,
  fundName: "Holiday",
  fundText: "50.00",
};
const stored = (extra: object) => JSON.stringify({ v: SETUP_DRAFT_VERSION, user: "u1", ...good, ...extra });

describe("the setup draft (R117)", () => {
  beforeEach(() => localStorage.clear());

  it("reads back what was stored, for the same person", () => {
    expect(readSetupDraft(stored({}), "u1")).toEqual(good);
  });

  it("ignores another person's draft, an old version, and what isn't JSON or an object", () => {
    expect(readSetupDraft(stored({}), "u2")).toBeNull();
    expect(readSetupDraft(stored({ v: 0 }), "u1")).toBeNull();
    expect(readSetupDraft(JSON.stringify({ ...good }), "u1")).toBeNull();
    expect(readSetupDraft("{not json", "u1")).toBeNull();
    expect(readSetupDraft("[1,2]", "u1")).toBeNull();
    expect(readSetupDraft("null", "u1")).toBeNull();
    expect(readSetupDraft(null, "u1")).toBeNull();
  });

  it("drops each field that is the wrong shape and keeps the rest", () => {
    const bad = readSetupDraft(
      stored({
        step: 7,
        pay: { schedule: "weekly", startDay: 24, anchor: null },
        currency: "XYZ",
        incomeText: 12,
        ticked: "x",
        own: null,
        idea: "two",
        fundName: ["Holiday"],
        fundText: 5,
      }),
      "u1",
    );
    expect(bad).toEqual({});
    expect(readSetupDraft(stored({ step: 1.5, own: [{ name: "Pets", kind: "maybe" }], ticked: ["a", 3] }), "u1")).toEqual({
      ...good,
      step: undefined,
      own: undefined,
      ticked: undefined,
    });
    expect(readSetupDraft(stored({ pay: { schedule: "monthly_date", startDay: 32, anchor: null } }), "u1")?.pay).toBeUndefined();
    expect(readSetupDraft(stored({ pay: { schedule: "every_4_weeks", startDay: 1, anchor: "24 Dec" } }), "u1")?.pay).toBeUndefined();
    expect(readSetupDraft(stored({ pay: { schedule: "every_4_weeks", startDay: 1, anchor: "2026-12-24" } }), "u1")?.pay).toEqual({
      schedule: "every_4_weeks",
      startDay: 1,
      anchor: "2026-12-24",
    });
    expect(readSetupDraft(stored({ idea: null, fundText: null }), "u1")).toMatchObject({ idea: null, fundText: null });
  });

  it("stores with the version and the person, and clears", () => {
    storeSetupDraft(good, "u1");
    expect(JSON.parse(localStorage.getItem(SETUP_DRAFT_KEY)!)).toEqual({ v: SETUP_DRAFT_VERSION, user: "u1", ...good });
    clearSetupDraft();
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
  });
});
