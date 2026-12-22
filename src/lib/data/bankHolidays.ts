import type { SupabaseClient } from "@supabase/supabase-js";
import { parseBankHolidays } from "@/lib/calc";

/** GOV.UK's list of bank holidays in England and Wales, Scotland and Northern Ireland (R122). */
export const GOV_UK_BANK_HOLIDAYS = "https://www.gov.uk/bank-holidays.json";

/** GOV.UK couldn't be read, or sent something that isn't its list: nothing was saved. */
export class BankHolidaysUnavailableError extends Error {
  constructor(reason: string) {
    super(`Bank holidays not updated: ${reason}`);
    this.name = "BankHolidaysUnavailableError";
  }
}

/**
 * Reads GOV.UK's bank-holidays.json and upserts every region's dates into bank_holidays, with the
 * service role (`supabase` is the admin client; nobody signed in may write the table). Returns how
 * many rows were saved. Dates GOV.UK has dropped (it lists a few years) stay, as past budgets still
 * need them. When the fetch fails, times out or returns anything but the full list, it throws
 * BankHolidaysUnavailableError and the stored rows are left exactly as they were: the app never
 * depends on GOV.UK being up.
 */
export async function refreshBankHolidays(supabase: SupabaseClient, fetchImpl: typeof fetch = fetch): Promise<number> {
  let json: unknown;
  try {
    const res = await fetchImpl(GOV_UK_BANK_HOLIDAYS, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!res.ok) throw new BankHolidaysUnavailableError(`GOV.UK answered ${res.status}`);
    json = await res.json();
  } catch (e) {
    throw e instanceof BankHolidaysUnavailableError ? e : new BankHolidaysUnavailableError(e instanceof Error ? e.message : String(e));
  }
  const rows = parseBankHolidays(json);
  if (!rows) throw new BankHolidaysUnavailableError("the file isn't GOV.UK's list of three regions");
  const { error } = await supabase.from("bank_holidays").upsert(rows, { onConflict: "region,date" });
  if (error) throw error;
  return rows.length;
}
