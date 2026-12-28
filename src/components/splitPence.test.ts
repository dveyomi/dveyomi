import { describe, expect, it } from "vitest";
import { toPence } from "./splitPence";

const parse = (t: string) => {
  const n = Number(t.replace(/[£,]/g, ""));
  return t.trim() === "" ? null : Number.isFinite(n) ? Math.round(n * 100) : null;
};

describe("toPence by percentage", () => {
  it("£333.33 at 20/30/50: the spare penny goes to the share with the largest remainder, and it adds up", () => {
    // 6666.6, 9999.9, 16666.5: floors 6666, 9999, 16666 (33331); the 2 spare go to .9, then .6.
    const out = toPence(["a", "b", "c"], { a: "20", b: "30", c: "50" }, "percent", 33333, parse);
    expect(out).toEqual({ a: 6667, b: 10000, c: 16666 });
    expect(out.a! + out.b! + out.c!).toBe(33333);
  });

  it("1p at 50/50: one share gets it, the other nothing", () => {
    const out = toPence(["a", "b"], { a: "50", b: "50" }, "percent", 1, parse);
    expect(out.a! + out.b!).toBe(1);
    expect([out.a, out.b].sort()).toEqual([0, 1]);
  });

  it("shares that don't add up to 100% are left unrounded up (no penny is invented)", () => {
    expect(toPence(["a", "b"], { a: "20", b: "30" }, "percent", 33333, parse)).toEqual({ a: 6666, b: 9999 });
  });

  it("reads a share while it's being typed: .5, 12. and 12.5% are shares; money is never read in % mode", () => {
    expect(toPence(["a", "b", "c"], { a: ".5", b: "12.", c: "12.5%" }, "percent", 100000, parse)).toEqual({ a: 500, b: 12000, c: 12500 });
    expect(toPence(["a"], { a: "£50" }, "percent", 100000, parse)).toEqual({ a: null });
    expect(toPence(["a"], { a: "." }, "percent", 100000, parse)).toEqual({ a: null });
  });

  it("an amount kept as typed (passed apart from the texts) counts as itself, beside the shares of the total", () => {
    expect(toPence(["a", "b"], { b: "50" }, "percent", 20000, parse, { a: 10000 })).toEqual({ a: 10000, b: 10000 });
    // Kept £100.00 + 50% of £200.01 doesn't make the total, so no penny is rounded up.
    expect(toPence(["a", "b"], { b: "50" }, "percent", 20001, parse, { a: 10000 })).toEqual({ a: 10000, b: 10000 });
  });

  it("kept amounts and shares that make the total get the spare penny", () => {
    // £100.01 kept + 20% + 30% of £200.02: 4000.4 and 6000.6 floor to 10000, so the spare penny goes to the .6.
    expect(toPence(["a", "b", "c"], { b: "20", c: "30" }, "percent", 20002, parse, { a: 10001 })).toEqual({ a: 10001, b: 4000, c: 6001 });
  });

  it("kept amounts are ignored in Amount mode, where the texts are the amounts", () => {
    expect(toPence(["a"], { a: "£20" }, "amount", 20000, parse, { a: 10000 })).toEqual({ a: 2000 });
  });
});
