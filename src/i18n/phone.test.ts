import { describe, expect, it } from "vitest";
import { fromPhone } from "./phone";

describe("fromPhone (R114, R116: the phone's language and region)", () => {
  it("Chinese in Taiwan: 繁體中文 and NT$", () => {
    expect(fromPhone("zh-TW,zh;q=0.9,en;q=0.8")).toEqual({ locale: "zh-TW", currency: "TWD" });
  });
  it("British English: English and pounds; US English: dollars", () => {
    expect(fromPhone("en-GB,en;q=0.9")).toEqual({ locale: "en-GB", currency: "GBP" });
    expect(fromPhone("en-US")).toEqual({ locale: "en-GB", currency: "USD" });
  });
  it("the euro countries, Japan and Nigeria get their currency; English words", () => {
    expect(fromPhone("de-DE,de;q=0.9")).toEqual({ locale: "en-GB", currency: "EUR" });
    expect(fromPhone("fr-FR")).toMatchObject({ currency: "EUR" });
    expect(fromPhone("ja-JP")).toEqual({ locale: "en-GB", currency: "JPY" });
    expect(fromPhone("en-NG")).toMatchObject({ currency: "NGN" });
  });
  it("any Chinese is 繁體中文; nothing known is English and pounds", () => {
    expect(fromPhone("zh-HK")).toMatchObject({ locale: "zh-TW" });
    expect(fromPhone(null)).toEqual({ locale: "en-GB", currency: "GBP" });
    expect(fromPhone("xx")).toEqual({ locale: "en-GB", currency: "GBP" });
  });
});
