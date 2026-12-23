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
  ["卡片", "刷卡 (Card); 卡片 has no other use in the app"],
];

type Tree = { [key: string]: unknown };

/**
 * Every [path, English, Chinese] pair, walking both dictionaries side by side. A message that is a
 * function is called with placeholder arguments (1 for each), so `cardAmount` or `accountLength`
 * are checked too; one that can't take them is skipped.
 */
function pairs(en: Tree, zh: Tree, path: string[] = []): [string, string, string][] {
  return Object.entries(en).flatMap(([key, value]): [string, string, string][] => {
    const other = zh[key];
    const here = [...path, key].join(".");
    if (typeof value === "string" && typeof other === "string") return [[here, value, other]];
    if (typeof value === "function" && typeof other === "function") {
      const args = Array.from({ length: value.length }, () => 1);
      try {
        const [a, b] = [value(...args), other(...args)];
        return typeof a === "string" && typeof b === "string" ? [[here, a, b]] : [];
      } catch {
        return [];
      }
    }
    if (value && typeof value === "object" && other && typeof other === "object") return pairs(value as Tree, other as Tree, here.split("."));
    return [];
  });
}

const all = pairs(enGB as unknown as Tree, zhTW as unknown as Tree);

describe("zh-TW wording (language.md)", () => {
  it.each(banned)("never says %s (use %s)", (phrase) => {
    expect(source.includes(phrase), `zh-TW.ts contains ${phrase}`).toBe(false);
  });

  it("finds the Card and Account messages it checks, functions included", () => {
    const card = all.filter(([, en]) => /\bCard\b/.test(en)).map(([path]) => path);
    const account = all.filter(([, en]) => /\bAccount\b/.test(en)).map(([path]) => path);
    expect(card).toEqual(expect.arrayContaining(["trips.filterCard", "trips.cardAmount", "trips.splitPercent"]));
    expect(account).toEqual(expect.arrayContaining(["expenseChecks.accountLength"]));
  });

  it("says 刷卡 wherever the English says Card", () => {
    const wrong = all.filter(([, en, zh]) => /\bCard\b/.test(en) && !zh.includes("刷卡")).map(([path, , zh]) => `${path}: ${zh}`);
    expect(wrong).toEqual([]);
  });

  it("says 帳號 wherever the English says Account, never 帳戶 (a bank account in a sentence may keep 帳戶)", () => {
    const wrong = all.filter(([, en, zh]) => /\bAccount\b/.test(en) && zh.includes("帳戶")).map(([path, , zh]) => `${path}: ${zh}`);
    expect(wrong).toEqual([]);
  });
});

describe("16 Dec terms (language.md)", () => {
  it("names the amber Tight status 有點吃緊 (R12)", () => {
    expect(enGB.ui.status.tight).toBe("Tight");
    expect(zhTW.ui.status.tight).toBe("有點吃緊");
  });
});

describe("a trip's Over the budget by (H3-10, H4-4)", () => {
  it("is 超支, so it doesn't repeat the 超出預算 pill beside it (language.md: 超支 £12.40)", () => {
    expect(zhTW.tripView.overTheBudgetBy).toBe("超支");
    expect(zhTW.trips.overBudget).toBe("超出預算");
  });
});

describe("currency names (language.md, 16 Dec)", () => {
  // One map since Task 14: prefs.currencyName (A2a, I2, H4-8's "I changed it back"). I1's short "£ Pound" is
  // the board's own wording, prefs.shortCurrency.
  it("names all six home currencies in both languages, in one map", () => {
    expect(enGB.prefs.currencyName).toEqual({ GBP: "Pound sterling", EUR: "Euro", USD: "US dollar", TWD: "New Taiwan dollar", JPY: "Japanese yen", NGN: "Nigerian naira" });
    expect(zhTW.prefs.currencyName).toEqual({ GBP: "英鎊", EUR: "歐元", USD: "美元", TWD: "新台幣", JPY: "日圓", NGN: "奈及利亞奈拉" });
    expect("currencyNames" in enGB.settings).toBe(false);
  });
});

describe("D13's figure label (16 Dec)", () => {
  it("says Categories over by, never the same words as D10's Over budget by", () => {
    expect(enGB.budget.categoriesOverByTitle).toBe("Categories over by");
    expect(zhTW.budget.categoriesOverByTitle).toBe("各類別共超出");
    expect(zhTW.budget.categoriesOverByTitle).not.toBe(zhTW.budget.overByTitle);
  });
});

describe("Recurring payments' Paid from (Task 9 fix round 1)", () => {
  it("says the budget's 可花用的錢 for Spending money, never the trip's 零用錢", () => {
    expect(zhTW.recurring.form.spendingMoney).toBe("可花用的錢");
    expect(zhTW.recurring.form.spendingMoney).not.toBe("零用錢");
  });
});

describe("fund names and Set aside (Task 10b fix round 1)", () => {
  it("a fund's name is in 「」 wherever it is said, as savingNextFor has it", () => {
    expect(zhTW.expenseForm.savingNextFor("緊急預備金")).toContain("「緊急預備金」");
    expect(zhTW.expenseForm.into("緊急預備金")).toBe("存入「緊急預備金」");
    expect(zhTW.overview.source.fromFund("緊急預備金")).toBe("來自「緊急預備金」");
  });

  it("Set aside £50.00 is 存 £50.00", () => {
    expect(zhTW.expenseForm.setAsideAmount("£50.00")).toBe("存 £50.00");
  });
});
