import recorded from "./fixtures/bank-holidays.json";
import { parseBankHolidays, type BankHoliday } from "@/lib/calc/payday";

/**
 * A copy of GOV.UK's https://www.gov.uk/bank-holidays.json for tests and the local seed, so no test
 * ever calls GOV.UK. HAND-WRITTEN (21 Dec 2026): the sandbox it was made in couldn't reach gov.uk,
 * so it holds the 2026 and 2027 bank holidays of the three regions, written out in GOV.UK's shape
 * from the published dates. Replace it with a real download when one can be made; the seed check
 * (`src/test/seed.test.ts`) then says to regenerate `supabase/seed.sql`.
 */
export const RECORDED_BANK_HOLIDAYS: unknown = recorded;

export const BANK_HOLIDAYS: BankHoliday[] = parseBankHolidays(recorded)!;
