import { describe, expect, it } from "vitest";
import { suggestCategory, suggestionFor } from "./suggestCategory";

const cats = [
  { id: "g", name: "Grocery" },
  { id: "t", name: "Transport" },
  { id: "e", name: "Eating out & Socialising" },
  { id: "gift", name: "Gifts" },
];
const none = new Map<string, string>();

describe("suggestCategory", () => {
  it("uses the category you last used for the same name, ignoring case and spacing", () => {
    expect(suggestCategory("  TESCO   express ", new Map([["tesco express", "gift"]]), cats)).toBe("gift");
  });
  it("prefers your history over a keyword", () => {
    expect(suggestCategory("Tesco", new Map([["tesco", "gift"]]), cats)).toBe("gift");
  });
  it("matches a known merchant to your category with a matching name", () => {
    expect(suggestCategory("Tesco Metro", none, cats)).toBe("g");
    expect(suggestCategory("Uber to airport", none, cats)).toBe("t");
    expect(suggestCategory("Coffee with Sam", none, cats)).toBe("e");
    expect(suggestCategory("全聯 買菜", none, cats)).toBe("g");
  });
  it("matches whole words only", () => {
    expect(suggestCategory("Busybody book", none, cats)).toBeNull();
  });
  it("picks nothing for an unknown name, an empty name, or no matching category", () => {
    expect(suggestCategory("Zzz", none, cats)).toBeNull();
    expect(suggestCategory("   ", none, cats)).toBeNull();
    expect(suggestCategory("Tesco", none, [{ id: "x", name: "Fun" }])).toBeNull();
  });
  it("ignores history pointing at a category that no longer exists", () => {
    expect(suggestCategory("Tesco", new Map([["tesco", "deleted"]]), cats)).toBe("g");
  });
  it("knows the regular payments Recurring suggests (E5, E8): housing, bills and subscriptions", () => {
    const mine = [
      { id: "h", name: "Housing" },
      { id: "b", name: "Bills" },
      { id: "s", name: "Subscription" },
      { id: "f", name: "Fun" },
    ];
    expect(suggestCategory("Council tax", none, mine)).toBe("h");
    expect(suggestCategory("Rent", none, mine)).toBe("h");
    expect(suggestCategory("Phone", none, mine)).toBe("b");
    expect(suggestCategory("Energy", none, mine)).toBe("b");
    expect(suggestCategory("Netflix", none, mine)).toBe("s");
    expect(suggestCategory("房租", none, mine)).toBe("h");
    // No subscriptions category: Netflix is still fun.
    expect(suggestCategory("Netflix", none, mine.filter((c) => c.id !== "s"))).toBe("f");
  });
});

describe("suggestionFor (C4, C5, C6): the category and why", () => {
  const cats = [
    { id: "g", name: "Grocery" },
    { id: "t", name: "Transport" },
  ];
  it("says a name used before was chosen last time", () => {
    expect(suggestionFor("Waitrose", new Map([["waitrose", "g"]]), cats)).toEqual({ categoryId: "g", why: "history" });
  });
  it("names the known word it found", () => {
    expect(suggestionFor("Uber to the airport", new Map(), cats)).toEqual({ categoryId: "t", why: "word", word: "uber" });
  });
  it("has nothing for no match", () => {
    expect(suggestionFor("Birthday card", new Map(), cats)).toBeNull();
  });
});
