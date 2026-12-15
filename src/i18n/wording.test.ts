import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { enGB } from "./messages/en-GB";
import { zhTW } from "./messages/zh-TW";

/**
 * docs/design/language.md: zh-TW reads like a Taiwanese app wrote it, and its term list gives one
 * Chinese word per English term. Each phrase here is one the guide replaced; add any newly replaced
 * term so it can't come back.
 */
const source = readFileSync(join(__dirname, "messages/zh-TW.ts"), "utf8");

const banned: [string, string][] = [
  ["您", "你 (language.md: 你, never 您)"],
  ["稍後決定", "之後再決定"],
  ["稍後再決定", "之後再決定"],
  ["稍後再說", "先不要 (Not now)"],
  ["需要處理", "待處理"],
  ["稍後再設定", "先跳過"],
];

type Tree = { [key: string]: unknown };

/** Every [path, English, Chinese] pair of plain strings, walking both dictionaries side by side. */
function pairs(en: Tree, zh: Tree, path: string[] = []): [string, string, string][] {
  return Object.entries(en).flatMap(([key, value]): [string, string, string][] => {
    const other = zh[key];
    if (typeof value === "string" && typeof other === "string") return [[[...path, key].join("."), value, other]];
    if (value && typeof value === "object" && other && typeof other === "object") return pairs(value as Tree, other as Tree, [...path, key]);
    return [];
  });
}

const all = pairs(enGB as unknown as Tree, zhTW as unknown as Tree);

describe("zh-TW wording (language.md)", () => {
  it.each(banned)("never says %s (use %s)", (phrase) => {
    expect(source.includes(phrase), `zh-TW.ts contains ${phrase}`).toBe(false);
  });

  it("finds the Card and Account keys it checks", () => {
    expect(all.filter(([, en]) => en === "Card").length).toBeGreaterThan(0);
    expect(all.filter(([, en]) => en === "Account").length).toBeGreaterThan(0);
  });

  it("says 刷卡 for Card, never 卡片", () => {
    const wrong = all.filter(([, en, zh]) => en === "Card" && zh !== "刷卡").map(([path, , zh]) => `${path}: ${zh}`);
    expect(wrong).toEqual([]);
  });

  it("says 帳號 for Account, never 帳戶", () => {
    const wrong = all.filter(([, en, zh]) => en === "Account" && zh.includes("帳戶")).map(([path, , zh]) => `${path}: ${zh}`);
    expect(wrong).toEqual([]);
  });
});
