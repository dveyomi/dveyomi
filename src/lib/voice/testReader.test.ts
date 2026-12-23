import { describe, expect, it } from "vitest";
import { normaliseEntries } from "./entries";
import { readEntriesForTest } from "./testReader";

const categories = [
  { id: "eat", name: "Eating out & Socialising", kind: "want" as const },
  { id: "groc", name: "Grocery", kind: "need" as const },
  { id: "bus", name: "Transport", kind: "need" as const },
  { id: "fit", name: "Health and fitness", kind: "want" as const },
  { id: "shop", name: "Shopping", kind: "want" as const },
  { id: "sub", name: "Subscription", kind: "want" as const },
];
const ctx = { today: "2026-12-13", home: "GBP", categories, cashCurrencies: ["TWD"] };
const read = (text: string) => normaliseEntries(readEntriesForTest(text, ctx), ctx);

describe("readEntriesForTest (the local audit's stand-in for Claude, never used with a key)", () => {
  it("reads C11's words: yesterday, pounds by card, the corrected Uber, and Boots heard as boats", () => {
    const out = read("Yesterday. Tesco 34.20, Pret 6.95, Uber home 142, which was 14.20, cinema 24, popcorn 6.50, and boats 8.99");
    expect(out.map((e) => [e.name, e.amount, e.paidWith, e.date])).toEqual([
      ["Tesco", 3420, "card", "2026-12-12"],
      ["Pret", 695, "card", "2026-12-12"],
      ["Uber home", 1420, "card", "2026-12-12"],
      ["Cinema", 2400, "card", "2026-12-12"],
      ["Popcorn", 650, "card", "2026-12-12"],
      ["Boots", 899, "card", "2026-12-12"],
    ]);
    expect(out[0].categoryId).toBe("groc");
    expect(out[2]).toMatchObject({ categoryId: "bus", correctedFrom: "142" });
    expect(out[5]).toMatchObject({ heard: "boats", categoryId: "fit" });
  });

  it("reads CT11's words: NT$ cash until the card, squid heard as squares, Spotify a bill at home", () => {
    const out = read(
      "Yesterday at the night market. Sweet potato 35 Taiwanese dollars, hammer game 200, gun game 110, lottery 200, guava drink 600, which was 60, squares 100, and a key ring game 80. And on my card, a phone case 12.99 pounds, and Spotify 11.99",
    );
    expect(out.map((e) => [e.name, e.currency, e.amount])).toEqual([
      ["Sweet potato", "TWD", 3500],
      ["Hammer game", "TWD", 20000],
      ["Gun game", "TWD", 11000],
      ["Lottery", "TWD", 20000],
      ["Guava drink", "TWD", 6000],
      ["Squid", "TWD", 10000],
      ["Key ring game", "TWD", 8000],
      ["Phone case", "GBP", 1299],
      ["Spotify", "GBP", 1199],
    ]);
    expect(out[5]).toMatchObject({ heard: "squares", categoryId: "eat" });
    expect(out[8]).toMatchObject({ atHome: true, categoryId: "sub" });
    expect(out[7].categoryId).toBe("shop");
  });

  it("finds nothing in words with no amounts (C17)", () => {
    expect(read("Um, so at the market we got some stuff and then the games after…")).toEqual([]);
  });
});
