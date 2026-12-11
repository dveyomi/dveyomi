import { describe, expect, it } from "vitest";
import { allocateCash, rateText, type CashSource } from "./cash";

const source = (over: Partial<CashSource> & { id: string }): CashSource => ({
  date: "2026-12-01",
  createdAt: "2026-12-01T10:00:00Z",
  localAmount: 500000,
  homeAmount: 11000,
  leftLocal: 500000,
  leftHome: 11000,
  ...over,
});

describe("allocateCash", () => {
  it("prices a spend at its withdrawal's rate: 200 of 5,000 THB for £110 is £4.40", () => {
    expect(allocateCash([source({ id: "a" })], 20000)).toEqual({ parts: [{ withdrawalId: "a", local: 20000, home: 440 }], home: 440 });
  });

  it("takes the oldest withdrawal first, splitting across two; the part that empties one takes exactly its home left", () => {
    const a = source({ id: "a", leftLocal: 10000, leftHome: 220 });
    const b = source({ id: "b", date: "2026-12-03", localAmount: 300000, homeAmount: 7000, leftLocal: 300000, leftHome: 7000 });
    expect(allocateCash([b, a], 30000)).toEqual({
      parts: [
        { withdrawalId: "a", local: 10000, home: 220 },
        { withdrawalId: "b", local: 20000, home: 467 },
      ],
      home: 687,
    });
  });

  it("orders withdrawals on the same day by when they were recorded", () => {
    const later = source({ id: "later", createdAt: "2026-12-01T12:00:00Z", homeAmount: 12000, leftHome: 12000 });
    const earlier = source({ id: "earlier" });
    const result = allocateCash([later, earlier], 100);
    expect("parts" in result && result.parts[0].withdrawalId).toBe("earlier");
  });

  it("skips empty withdrawals and says how much cash is short", () => {
    expect(allocateCash([source({ id: "a", leftLocal: 0, leftHome: 0 }), source({ id: "b", leftLocal: 1000 })], 1500)).toEqual({ short: 500 });
    expect(allocateCash([], 1)).toEqual({ short: 1 });
  });

  it("never prices a spend below 1p in all", () => {
    expect(allocateCash([source({ id: "a" })], 1)).toEqual({ parts: [{ withdrawalId: "a", local: 1, home: 0 }], home: 1 });
  });
});

describe("rateText", () => {
  it("is local units per one home unit, to 2 decimals", () => {
    expect(rateText(500000, 11000)).toBe("45.45");
    expect(rateText(10000, 10000)).toBe("1.00");
    expect(rateText(19012000, 100000)).toBe("190.12");
  });
});
