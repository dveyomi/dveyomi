import { describe, expect, it } from "vitest";
import { buildVoicePrompt, normaliseEntries, VOICE_SCHEMA } from "./entries";

const categories = [
  { id: "eat", name: "Eating out & Socialising", kind: "want" as const },
  { id: "groc", name: "Grocery", kind: "need" as const },
];
const ctx = { today: "2026-12-12", home: "GBP", categories, cashCurrencies: ["TWD"] };

describe("buildVoicePrompt", () => {
  it("names today, the home currency, the cash currencies and each category by id", () => {
    const { system, user } = buildVoicePrompt("sweet potato 35", ctx);
    expect(system).toContain("2026-12-12");
    expect(system).toContain("GBP");
    expect(system).toContain("TWD");
    expect(system).toContain('"eat": Eating out & Socialising (want)');
    expect(user).toContain("sweet potato 35");
  });

  it("asks for the word it fixed, the amount it replaced, and whether a pounds bill belongs at home (C13, CT13)", () => {
    const { system } = buildVoicePrompt("squares 100", ctx);
    expect(system).toMatch(/"heard"/);
    expect(system).toMatch(/"correctedFrom"/);
    expect(system).toMatch(/"atHome".*Spotify/);
  });

  it("names today's weekday and says a day said once covers every purchase after it", () => {
    const { system } = buildVoicePrompt("Yesterday: coffee 3.50, lunch 12", ctx);
    expect(system).toContain("Saturday 12 December 2026");
    expect(system).toMatch(/said once.*applies to every purchase after it/);
  });

  it("asks for an object with an entries list, every field required", () => {
    expect(VOICE_SCHEMA.type).toBe("object");
    expect(VOICE_SCHEMA.properties.entries.items.required).toEqual(["name", "amount", "currency", "categoryId", "date", "heard", "correctedFrom", "atHome"]);
  });
});

describe("normaliseEntries", () => {
  it("turns local amounts into cash in that currency and home amounts into card pence", () => {
    const out = normaliseEntries(
      {
        entries: [
          { name: "Sweet potato", amount: "35", currency: "TWD", categoryId: "eat", date: "2026-12-12" },
          { name: "Coffee", amount: "3.50", currency: "GBP", categoryId: "eat", date: "2026-12-11" },
        ],
      },
      ctx,
    );
    expect(out).toEqual([
      { name: "Sweet potato", paidWith: "cash", currency: "TWD", amount: 3500, categoryId: "eat", date: "2026-12-12" },
      { name: "Coffee", paidWith: "card", currency: "GBP", amount: 350, categoryId: "eat", date: "2026-12-11" },
    ]);
  });

  it("drops a category that isn't yours, a bad date becomes today, and unusable amounts or names are left out", () => {
    const out = normaliseEntries(
      {
        entries: [
          { name: "Squid", amount: "100", currency: "TWD", categoryId: "nope", date: "yesterday" },
          { name: "Nothing", amount: "0", currency: "GBP", categoryId: "eat", date: "2026-12-12" },
          { name: "  ", amount: "5", currency: "GBP", categoryId: "eat", date: "2026-12-12" },
          { name: "Lottery", amount: "abc", currency: "TWD", categoryId: "eat", date: "2026-12-12" },
        ],
      },
      ctx,
    );
    expect(out).toEqual([{ name: "Squid", paidWith: "cash", currency: "TWD", amount: 10000, categoryId: null, date: "2026-12-12" }]);
  });

  it("a currency with no cash taken out stays in the list as cash, for the review to flag", () => {
    const [entry] = normaliseEntries({ entries: [{ name: "Bus", amount: "2", currency: "EUR", categoryId: null, date: "2026-12-12" }] }, ctx);
    expect(entry).toMatchObject({ paidWith: "cash", currency: "EUR", amount: 200 });
  });

  it("keeps what it heard, what it corrected and an at-home bill, only when given", () => {
    const out = normaliseEntries(
      {
        entries: [
          { name: "Boots", amount: "8.99", currency: "GBP", categoryId: "groc", date: "2026-12-12", heard: " boats ", correctedFrom: null, atHome: false },
          { name: "Uber home", amount: "14.20", currency: "GBP", categoryId: "eat", date: "2026-12-12", heard: null, correctedFrom: "142", atHome: false },
          { name: "Spotify", amount: "11.99", currency: "GBP", categoryId: "eat", date: "2026-12-12", heard: "", correctedFrom: "", atHome: true },
        ],
      },
      ctx,
    );
    expect(out[0]).toEqual({ name: "Boots", paidWith: "card", currency: "GBP", amount: 899, categoryId: "groc", date: "2026-12-12", heard: "boats" });
    expect(out[1]).toEqual(expect.objectContaining({ correctedFrom: "142" }));
    expect(out[1]).not.toHaveProperty("heard");
    expect(out[2]).toEqual(expect.objectContaining({ atHome: true }));
    expect(out[2]).not.toHaveProperty("heard");
  });

  it("anything that isn't the expected shape gives no entries", () => {
    expect(normaliseEntries(null, ctx)).toEqual([]);
    expect(normaliseEntries({ entries: "x" }, ctx)).toEqual([]);
  });
});
