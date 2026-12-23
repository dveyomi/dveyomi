import { cookies, headers } from "next/headers";
import { cache } from "react";
import { parseCurrency, parseLocale } from "@/lib/locale";
import { CURRENCY_COOKIE, LOCALE_COOKIE } from "./cookies";
import { DEFAULT_I18N, makeI18n, type I18n } from "./format";
import { fromPhone } from "./phone";

/**
 * The visitor's language and currency, from their cookies (request-time: call
 * it inside Suspense). Before either is chosen (signed out, or before setup), the phone's language
 * and region decide (R114, R116). Outside a request (tests, scripts) it is English and pounds.
 * Unknown cookie values count as the defaults.
 */
export const getServerI18n = cache(async (): Promise<I18n> => {
  try {
    const store = await cookies();
    const locale = store.get(LOCALE_COOKIE)?.value;
    const currency = store.get(CURRENCY_COOKIE)?.value;
    const phone = locale && currency ? null : await phoneDefaults();
    return makeI18n(locale ? parseLocale(locale) : (phone?.locale ?? parseLocale(locale)), currency ? parseCurrency(currency) : (phone?.currency ?? parseCurrency(currency)));
  } catch {
    return DEFAULT_I18N;
  }
});

/** The phone's language and currency from Accept-Language; none outside a request. */
async function phoneDefaults() {
  try {
    return fromPhone((await headers()).get("accept-language"));
  } catch {
    return null;
  }
}
