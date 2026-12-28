import { describe, expect, it } from "vitest";
import type { CategoryFigure } from "./budget";
import { coverPlan } from "./cover";

function fig(categoryId: string, kind: "need" | "want" | null, allocatedPence: number, spentPence: number): CategoryFigure {
  const noBudget = kind === null;
  return {
    categoryId,
    kind,
    allocatedPence,
    spentPence,
    leftPence: noBudget ? 0 : Math.max(0, allocatedPence - spentPence),
    overPence: noBudget ? spentPence : Math.max(0, spentPence - allocatedPence),
    noBudget,
  };
}

const none = new Set<string>();

describe("coverPlan (D13)", () => {
  it("counts only budgeted categories as over, as cover_overspend does, most over first", () => {
    const plan = coverPlan([fig("eating", "want", 16000, 22000), fig("gifts", null, 0, 5000), fig("shopping", "want", 12000, 15200)], [], none);
    expect(plan.over).toEqual([
      { categoryId: "eating", overPence: 6000 },
      { categoryId: "shopping", overPence: 3200 },
    ]);
  });

  it("has nothing to cover when only spending without a budget is over", () => {
    expect(coverPlan([fig("gifts", null, 0, 5000), fig("grocery", "need", 40000, 100)], [], none).over).toEqual([]);
  });

  it("offers only money not held for bills still due, and drops a category that has none spare", () => {
    const figures = [fig("eating", "want", 16000, 24420), fig("housing", "need", 95000, 0), fig("subs", "want", 6000, 0)];
    const bills = [
      { categoryId: "housing", pence: 95000 },
      { categoryId: "subs", pence: 1199 },
      { categoryId: "subs", pence: 1099 },
    ];
    expect(coverPlan(figures, bills, none).sources).toEqual([{ categoryId: "subs", leftPence: 6000, freePence: 6000 - 2298 }]);
  });

  it("never offers a category whose payments go to a debt", () => {
    const figures = [fig("eating", "want", 16000, 24420), fig("debts", "need", 22000, 0)];
    expect(coverPlan(figures, [], new Set(["debts"])).sources).toEqual([]);
  });

  it("lists wants before needs, each largest first (the board offers Grocery, a need, too)", () => {
    const figures = [
      fig("eating", "want", 16000, 24420),
      fig("grocery", "need", 40000, 38840),
      fig("transport", "need", 12000, 9000),
      fig("shopping", "want", 12000, 11000),
      fig("fun", "want", 5000, 1000),
    ];
    expect(coverPlan(figures, [], none).sources.map((s) => s.categoryId)).toEqual(["fun", "shopping", "transport", "grocery"]);
  });
});
