import { describe, expect, it } from "vitest";
import { cashCurrencyOptions, currencyDecimals, formatLocal, isCashCurrency, localToInputText, parseLocal, symbolOf } from "./cashCurrency";

describe("cash currencies", () => {
  it("lists currencies with at most 2 decimals, the home currency first, named in the user's language", () => {
    const en = cashCurrencyOptions("en-GB", "GBP");
    expect(en[0]).toEqual({ code: "GBP", name: "British Pound" });
    expect(en.find((c) => c.code === "THB")?.name).toBe("Thai Baht");
    expect(en.some((c) => c.code === "KWD")).toBe(false);
    expect(cashCurrencyOptions("zh-TW", "TWD").find((c) => c.code === "THB")?.name).toBe("泰銖");
  });

  it("knows which currencies have no minor unit", () => {
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("TWD")).toBe(0);
    expect(currencyDecimals("THB")).toBe(2);
  });

  it("parses typed amounts into hundredths: whole units for 0-decimal currencies", () => {
    expect(parseLocal("1,500", "JPY")).toBe(150000);
    expect(parseLocal("1500.5", "JPY")).toBeNull();
    expect(parseLocal("200", "THB")).toBe(20000);
    expect(parseLocal("12.50", "EUR")).toBe(1250);
    expect(parseLocal("0", "EUR")).toBeNull();
    expect(parseLocal("abc", "EUR")).toBeNull();
  });

  it("formats hundredths in the currency", () => {
    expect(formatLocal(150000, "JPY", "en-GB")).toBe("¥1,500");
    expect(formatLocal(20000, "THB", "en-GB")).toBe("฿200.00");
    expect(localToInputText(150000, "JPY")).toBe("1500");
    expect(localToInputText(1250, "EUR")).toBe("12.50");
  });
});

describe("formatLocal: dollars", () => {
  it("names dollars that aren't US dollars", () => {
    expect(formatLocal(250000, "TWD", "en-GB")).toBe("NT$2,500");
    expect(formatLocal(1000, "AUD", "en-GB")).toBe("A$10.00");
    expect(formatLocal(1000, "USD", "en-GB")).toBe("$10.00");
  });

  it("in zh-TW too, where the browser writes TWD as a bare $ (the hero and every cash amount)", () => {
    expect(symbolOf("TWD", "zh-TW")).toBe("NT$");
    expect(formatLocal(250000, "TWD", "zh-TW")).toBe("NT$2,500");
    expect(symbolOf("AUD", "zh-TW")).toBe("AU$");
    expect(symbolOf("USD", "zh-TW")).toBe("$");
    expect(symbolOf("JPY", "zh-TW")).toBe("¥");
    expect(symbolOf("TWD", "en-GB")).toBe("NT$");
  });
});

describe("home currencies and trip cash agree (16 Dec currencies)", () => {
  it("each home currency is a cash currency with the same decimals, so a trip's rates and cash in it line up", async () => {
    const { CURRENCIES, CURRENCY_CODES } = await import("@/lib/locale");
    expect(CURRENCY_CODES).toEqual(["GBP", "EUR", "USD", "TWD", "JPY", "NGN"]);
    for (const code of CURRENCY_CODES) {
      expect(isCashCurrency(code), code).toBe(true);
      expect(currencyDecimals(code), code).toBe(CURRENCIES[code].decimals);
    }
  });
});
