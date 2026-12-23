/**
 * The languages and currencies the app supports. Pure and client-safe: the
 * settings, the dictionaries and the money helpers all read from here.
 */

export const LOCALES = ["en-GB", "zh-TW"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en-GB";

/** Each language's name in that language, so anyone can find their own in the list. */
export const LANGUAGE_NAMES: Record<Locale, string> = { "en-GB": "English (UK)", "zh-TW": "繁體中文（台灣）" };

/** A stored value as a locale; anything missing or unknown is English. */
/** Each language in its own words: the I1 row, I2's list and A1's button. */
export const LANGUAGE_SELF: Record<Locale, string> = { "en-GB": "English", "zh-TW": "繁體中文" };
/** A1a's marks. */
export const LANGUAGE_MARK: Record<Locale, string> = { "en-GB": "EN", "zh-TW": "中" };

export function parseLocale(v: unknown): Locale {
  return LOCALES.find((l) => l === v) ?? DEFAULT_LOCALE;
}

/** The home currencies (docs/design/language.md, decided 16 Dec), in the order the picker lists them. */
export const CURRENCY_CODES = ["GBP", "EUR", "USD", "TWD", "JPY", "NGN"] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];
export const DEFAULT_CURRENCY: CurrencyCode = "GBP";

/** A stored value as a currency; anything missing or unknown is GBP. */
export function parseCurrency(v: unknown): CurrencyCode {
  return CURRENCY_CODES.find((c) => c === v) ?? DEFAULT_CURRENCY;
}

/**
 * How each currency is written. Amounts are always stored in hundredths. JPY has no minor unit, and
 * TWD is shown and entered in whole dollars, as prices are in Taiwan; the others have 2 decimals.
 */
export const CURRENCIES: Record<CurrencyCode, { symbol: "£" | "€" | "$" | "NT$" | "¥" | "₦"; decimals: 2 | 0 }> = {
  GBP: { symbol: "£", decimals: 2 },
  EUR: { symbol: "€", decimals: 2 },
  USD: { symbol: "$", decimals: 2 },
  TWD: { symbol: "NT$", decimals: 0 },
  JPY: { symbol: "¥", decimals: 0 },
  NGN: { symbol: "₦", decimals: 2 },
};

/** Whether amounts in `currency` have pence (cents, kobo): 2 decimals, else whole units. */
export const hasMinorUnit = (currency: CurrencyCode): boolean => CURRENCIES[currency].decimals === 2;
