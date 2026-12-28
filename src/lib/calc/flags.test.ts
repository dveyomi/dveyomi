import { describe, expect, it } from "vitest";
import { flagEmoji, flagFor, searchFlags } from "./flags";

describe("flagFor", () => {
  it("picks a country's flag from a trip name, a country or a well-known city", () => {
    expect(flagFor("Japan")).toBe("🇯🇵");
    expect(flagFor("Taiwan 🇹🇼")).toBe("🇹🇼");
    expect(flagFor("Lisbon")).toBe("🇵🇹");
    expect(flagFor("Weekend in Paris")).toBe("🇫🇷");
    expect(flagFor("台灣")).toBe("🇹🇼");
    expect(flagFor("New York")).toBe("🇺🇸");
  });
  it("is null when nothing matches, or when the name names more than one country", () => {
    expect(flagFor("Europe tour")).toBeNull();
    expect(flagFor("Spain and Portugal")).toBeNull();
    expect(flagFor("")).toBeNull();
  });
});

describe("flagEmoji / searchFlags", () => {
  it("builds a flag from a two-letter code and finds countries by name", () => {
    expect(flagEmoji("GB")).toBe("🇬🇧");
    expect(searchFlags("port")[0]).toEqual({ code: "PT", name: "Portugal", flag: "🇵🇹" });
    expect(searchFlags("").length).toBeGreaterThan(40);
  });
});

describe("searchFlags says which city found a country (H1-5)", () => {
  it("Lis finds Portugal by Lisbon, and Lithuania by name", () => {
    const found = searchFlags("Lis");
    expect(found.find((c) => c.name === "Portugal")).toMatchObject({ match: "Lisbon" });
    expect(found.find((c) => c.name === "Lithuania")?.match).toBeUndefined();
  });
});
