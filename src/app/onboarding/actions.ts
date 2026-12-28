"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CURRENCY_COOKIE, PREF_COOKIE_OPTIONS } from "@/i18n/cookies";
import { getServerI18n } from "@/i18n/server";
import { AlreadyOnboardedError } from "@/lib/data/onboarding";
import { checkSetup, completeSetup } from "@/lib/data/setup";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/**
 * Saves setup (A3b's Start budgeting or Skip for now). The input is untrusted: it is checked here
 * before anything is written, and the first budget starts on the user's today on the server (R120).
 * From A1b it lands on Expenses with the fresh budget (A4); after "Set up later" (A7), on Budget.
 */
export async function finishSetup(raw: unknown, later: boolean): Promise<{ error: string }> {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/onboarding");
  const i18n = await getServerI18n();
  const checked = checkSetup(raw, i18n);
  if (!checked.ok) return { error: checked.error };
  try {
    await completeSetup(await createClient(), userId, checked.value, await getToday());
  } catch (e) {
    // Already saved (a repeat or double submit): the budget is there.
    if (!(e instanceof AlreadyOnboardedError)) {
      console.error("completeSetup failed", e);
      return { error: i18n.m.setup.saveFailed };
    }
  }
  (await cookies()).set(CURRENCY_COOKIE, checked.value.currency, PREF_COOKIE_OPTIONS);
  redirect(later ? "/budget" : "/expenses");
}
