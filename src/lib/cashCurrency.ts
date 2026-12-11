import type { CurrencyCode, Locale } from "@/lib/locale";

/**
 * The currencies cash can be in (spec 2026-12-11): any the browser knows with
 * at most 2 decimals. Amounts are hundredths, as everywhere; a currency with
 * no minor unit (JPY, KRW, TWD…) is typed in whole units and stored ×100.
 * Pure and client-safe.
 */

const fractionDigits = (code: string): number =>
  new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits ?? 2;

/** Shown in whole units though ISO gives them 2 decimals, as the app already does for TWD (prices in Taiwan are whole dollars). */
const WHOLE_UNITS = new Set(["TWD"]);

/** 0 for currencies without a minor unit (and TWD), else 2. */
export function currencyDecimals(code: string): 0 | 2 {
  return WHOLE_UNITS.has(code) || fractionDigits(code) === 0 ? 0 : 2;
}

/** Whether `code` is a currency cash can be in. */
export function isCashCurrency(code: unknown): code is string {
  if (typeof code !== "string" || !/^[A-Z]{3}$/.test(code)) return false;
  try {
    return fractionDigits(code) <= 2;
  } catch {
    return false;
  }
}

/** Every cash currency with its name in `locale`, the home currency first, then by name. */
export function cashCurrencyOptions(locale: Locale, home: CurrencyCode): { code: string; name: string }[] {
  const names = new Intl.DisplayNames([locale], { type: "currency" });
  const all = Intl.supportedValuesOf("currency")
    .filter((c) => fractionDigits(c) <= 2)
    .map((code) => ({ code, name: names.of(code) ?? code }));
  const rest = all.filter((c) => c.code !== home).sort((a, b) => a.name.localeCompare(b.name, locale));
  const first = all.find((c) => c.code === home);
  return first ? [first, ...rest] : rest;
}

/** A typed amount in `code` as positive hundredths, or null. Whole units only for 0-decimal currencies. */
export function parseLocal(text: string, code: string): number | null {
  const raw = text.trim().replace(/^[^\d]+/, "");
  const decimals = currencyDecimals(code);
  const pattern = decimals === 0 ? /^(\d{1,3}(,\d{3})+|\d+)$/ : /^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/;
  if (!pattern.test(raw)) return null;
  const [whole, frac = ""] = raw.replace(/,/g, "").split(".");
  const hundredths = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(hundredths) && hundredths > 0 ? hundredths : null;
}

/** "narrowSymbol", except where that is a bare "$" for a currency that isn't the US dollar (TWD → "NT$", AUD → "A$"). */
function display(code: string, locale: Locale): "narrowSymbol" | "symbol" {
  if (code === "USD") return "narrowSymbol";
  const narrow = new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0);
  return narrow.find((p) => p.type === "currency")?.value === "$" ? "symbol" : "narrowSymbol";
}

/** Hundredths of `code` written for people: "¥1,500", "฿200.00", "NT$2,500". */
export function formatLocal(hundredths: number, code: string, locale: Locale): string {
  const decimals = currencyDecimals(code);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
    currencyDisplay: display(code, locale),
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(decimals === 0 ? Math.round(hundredths / 100) : hundredths / 100);
}

/** Hundredths as the text an amount field starts from: "1500" for JPY, "12.50" for EUR. */
export function localToInputText(hundredths: number, code: string): string {
  if (currencyDecimals(code) === 0) return String(Math.round(hundredths / 100));
  return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, "0")}`;
}

/** The short symbol people know for `code` in `locale`: "฿", "¥", "€". */
export function symbolOf(code: string, locale: Locale): string {
  const parts = new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: display(code, locale) }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? code;
}
