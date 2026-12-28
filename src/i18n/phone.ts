import { DEFAULT_CURRENCY, DEFAULT_LOCALE, type CurrencyCode, type Locale } from "@/lib/locale";

const EURO = new Set(["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"]);
const BY_REGION: Record<string, CurrencyCode> = { GB: "GBP", US: "USD", TW: "TWD", JP: "JPY", NG: "NGN" };
const BY_LANGUAGE: Record<string, CurrencyCode> = { ja: "JPY", de: "EUR", fr: "EUR", es: "EUR", it: "EUR", nl: "EUR", pt: "EUR", fi: "EUR", el: "EUR" };

/**
 * The language and home currency to start with before any is chosen (R114: sign-in starts in the
 * phone's language; R116, R118: the home currency defaults from the phone's region), from the
 * browser's Accept-Language. Any Chinese is 繁體中文; everything else is English.
 */
export function fromPhone(acceptLanguage: string | null | undefined): { locale: Locale; currency: CurrencyCode } {
  const first = (acceptLanguage ?? "").split(",")[0]?.split(";")[0]?.trim() ?? "";
  const [lang = "", region = ""] = first.split("-");
  const language = lang.toLowerCase();
  const country = region.toUpperCase();
  const locale: Locale = language === "zh" ? "zh-TW" : DEFAULT_LOCALE;
  const currency = BY_REGION[country] ?? (EURO.has(country) ? "EUR" : undefined) ?? (language === "zh" ? "TWD" : BY_LANGUAGE[language]) ?? DEFAULT_CURRENCY;
  return { locale, currency };
}
