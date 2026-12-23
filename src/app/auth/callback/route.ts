import { NextResponse, type NextRequest } from "next/server";
import { CURRENCY_COOKIE, LOCALE_COOKIE } from "@/i18n/cookies";
import { fromPhone } from "@/i18n/phone";
import { parseCurrency, parseLocale } from "@/lib/locale";
import { safeNext } from "@/lib/safeNext";
import { createClient } from "@/lib/supabase/server";

/**
 * Google sends the user back here with a one-time code; swap it for a session. Someone with no budget
 * yet goes to setup (A1b, R115) unless a link sent them somewhere other than Budget. On the first such
 * sign-in their profile takes the language picked on sign-in (A1a) or, with none, the phone's (R114),
 * and the phone region's currency (R116, R118), so the app doesn't switch back to English and pounds.
 * That happens once (`signin_defaults_at`, 0045): what they choose later in Settings (I2) is kept.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const periods = await supabase.from("budget_periods").select("id").limit(1);
      if (!periods.error && periods.data.length === 0 && data.user) {
        const phone = fromPhone(request.headers.get("accept-language"));
        const picked = request.cookies.get(LOCALE_COOKIE)?.value;
        const money = request.cookies.get(CURRENCY_COOKIE)?.value;
        const language = picked ? parseLocale(picked) : phone.locale;
        const currency = money ? parseCurrency(money) : phone.currency;
        const saved = await supabase
          .from("profiles")
          .update({ language, currency, signin_defaults_at: new Date().toISOString() })
          .eq("user_id", data.user.id)
          .is("signin_defaults_at", null);
        if (saved.error) console.error("saving the sign-in language failed", saved.error);
        return NextResponse.redirect(`${origin}${next === "/budget" ? "/onboarding" : next}`);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=signin`);
}
