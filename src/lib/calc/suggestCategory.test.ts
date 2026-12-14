import { describe, expect, it } from "vitest";
import { suggestCategory } from "./suggestCategory";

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
});
