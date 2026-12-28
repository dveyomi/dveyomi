import { describe, expect, it } from "vitest";
import { fitTwoLines, guessWidth } from "./twoLines";

// 358 wide with 8 between: a phone's column. "More" is 86.
const fit = (widths: number[], keep: number[] = []) => fitTwoLines({ widths, last: 86, room: 358, gap: 8, keep });

describe("fitTwoLines (R43)", () => {
  it("keeps every pill when they and More fit two lines", () => {
    expect(fit([106, 118, 107, 117])).toEqual([0, 1, 2, 3]);
  });
  it("drops from the end, so long names never make a third line", () => {
    expect(fit([92, 138, 210, 148])).toEqual([0, 1, 2]);
  });
  it("always keeps the chosen and suggested ones", () => {
    expect(fit([92, 138, 210, 148], [3])).toEqual([0, 1, 3]);
  });
  it("counts More: two full lines leave no room for it", () => {
    expect(fit([358, 358])).toEqual([0]);
  });
  it("keeps the chosen one even when it can't fit", () => {
    expect(fit([358, 358, 358], [1, 2])).toEqual([1, 2]);
  });
});

describe("guessWidth: before the pills can be measured", () => {
  it.each([
    ["Grocery", 106],
    ["Eating out & Socialising", 210],
    ["More", 86],
  ])("%s is near its real %i", (name, real) => {
    expect(Math.abs(guessWidth(name) - real)).toBeLessThan(20);
  });
  it("counts a Chinese character as wider", () => {
    expect(guessWidth("外食社交")).toBeGreaterThan(guessWidth("Food"));
  });
});
