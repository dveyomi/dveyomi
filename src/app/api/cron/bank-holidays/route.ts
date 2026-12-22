import { BankHolidaysUnavailableError, refreshBankHolidays } from "@/lib/data/bankHolidays";
import { cronAuthorised } from "@/lib/cronSecret";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The weekly bank-holidays run (pg_cron → pg_net, migration 0030): GOV.UK's list into
 * bank_holidays with the service role, so paydays move for bank holidays without the app ever
 * calling GOV.UK while someone waits (R122). It must carry `Authorization: Bearer <CRON_SECRET>`.
 * When GOV.UK can't be read it answers 502 and the stored list stays as it was. Public in the
 * proxy (no session); the secret is the only way in.
 */
export async function POST(request: Request): Promise<Response> {
  if (!cronAuthorised(request)) return Response.json({ error: "unauthorised" }, { status: 401 });
  try {
    return Response.json({ saved: await refreshBankHolidays(createAdminClient(), fetch) });
  } catch (e) {
    console.error("cron/bank-holidays:", e);
    if (e instanceof BankHolidaysUnavailableError) return Response.json({ error: "unavailable" }, { status: 502 });
    return Response.json({ error: "save" }, { status: 500 });
  }
}
