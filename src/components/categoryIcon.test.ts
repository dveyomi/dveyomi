import { describe, expect, it } from "vitest";
import { categoryIcon, categorySeries, suggestIcon } from "./categoryIcon";

describe("suggestIcon", () => {
  it.each([
    ["Grocery", "cart"],
    ["Eating out & Socialising", "utensils"],
    ["Transport", "bus"],
    ["Rent", "home"],
    ["Health and fitness", "heart"],
    ["Subscription", "repeat"],
    ["Debts", "bank"],
    ["Taiwan trip", "plane"],
    ["Phone bill", "phone"],
    ["Gifts", "gift"],
    // From the larger Lucide set
    ["Pets", "paw"],
    ["Gym", "dumbbell"],
    ["Car", "car"],
    ["Coffee", "coffee"],
    ["Clothes", "shirt"],
    ["Kids", "baby"],
    ["Grooming & personal care", "scissors"],
    ["Cinema", "film"],
    ["Gaming", "gamepad"],
    ["Electricity", "zap"],
    ["Broadband", "wifi"],
    ["Pub & drinks", "beer"],
    ["Lent money", "hand-coins"],
    ["Course fees", "graduation"],
    ["Pharmacy", "pill"],
  ])("%s → %s", (name, icon) => {
    expect(suggestIcon(name)).toBe(icon);
  });

  it("is null for a name it can't place", () => {
    expect(suggestIcon("Zzz")).toBeNull();
    expect(suggestIcon("")).toBeNull();
  });
});

describe("categoryIcon", () => {
  it("prefers the saved icon, then the name, then the kind", () => {
    expect(categoryIcon({ icon: "gift", kind: "need", name: "Rent" })).toBe("gift");
    expect(categoryIcon({ icon: null, kind: "want", name: "Rent" })).toBe("home");
    expect(categoryIcon({ icon: null, kind: "need", name: "Zzz" })).toBe("home");
    expect(categoryIcon({ icon: null, kind: "want", name: "Zzz" })).toBe("wallet");
  });
});

describe("categorySeries", () => {
  it("keeps saved colours and gives the rest unused colours in name order", () => {
    const series = categorySeries([
      { id: "b", name: "Bills", colour: null },
      { id: "a", name: "Alpha", colour: "1" },
      { id: "c", name: "Coffee", colour: null },
    ]);
    expect(series.get("a")).toBe(1);
    expect(series.get("b")).toBe(2);
    expect(series.get("c")).toBe(3);
  });

  it("cycles once all eight are used, and ignores a colour it doesn't know", () => {
    const cats = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, name: `Cat ${i}`, colour: i === 0 ? "pink" : null }));
    const series = categorySeries(cats);
    expect(series.get("c0")).toBe(1);
    expect(series.get("c7")).toBe(8);
    expect(series.get("c8")).toBe(1);
  });
});
