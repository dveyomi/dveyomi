import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, queryAsPostgres } from "@/db/testClients";
import { BANK_HOLIDAYS, RECORDED_BANK_HOLIDAYS } from "@/test/bankHolidays";
import { BankHolidaysUnavailableError, refreshBankHolidays } from "./bankHolidays";

// The job behind /api/cron/bank-holidays (R122): GOV.UK's list into bank_holidays, every region,
// never touching the stored rows when the fetch fails. GOV.UK is never called: each test hands the
// job a recorded response.

const LATER = "2031-11-30";

async function stored() {
  const { data, error } = await admin.from("bank_holidays").select("region, date, title").order("region").order("date");
  if (error) throw error;
  return data;
}

const respond = (body: unknown, status = 200) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

let before: Awaited<ReturnType<typeof stored>>;
beforeAll(async () => {
  before = await stored();
});
afterAll(async () => {
  // Back to the seed: drop the later year and put any changed title back.
  await admin.from("bank_holidays").delete().gte("date", "2031-01-01");
  const { error } = await admin.from("bank_holidays").upsert(before, { onConflict: "region,date" });
  if (error) throw error;
});

describe("refreshBankHolidays", () => {
  it("saves every region from the recorded response", async () => {
    await admin.from("bank_holidays").delete().eq("region", "northern-ireland");
    const saved = await refreshBankHolidays(admin, respond(RECORDED_BANK_HOLIDAYS));
    expect(saved).toBe(BANK_HOLIDAYS.length);
    expect(await stored()).toEqual(BANK_HOLIDAYS.toSorted((a, b) => a.region.localeCompare(b.region) || a.date.localeCompare(b.date)));
  });

  it("adds new dates and updates titles, and keeps dates GOV.UK no longer lists", async () => {
    const next = structuredClone(RECORDED_BANK_HOLIDAYS) as Record<string, { events: { title: string; date: string }[] }>;
    next.scotland.events = [{ title: "St Andrew’s Day", date: LATER }, { title: "Christmas Day (renamed)", date: "2026-12-25" }];
    await refreshBankHolidays(admin, respond(next));
    const rows = await stored();
    expect(rows).toContainEqual({ region: "scotland", date: LATER, title: "St Andrew’s Day" });
    expect(rows).toContainEqual({ region: "scotland", date: "2026-12-25", title: "Christmas Day (renamed)" });
    // 30 Nov 2026 wasn't in this response, but past budgets still need it.
    expect(rows).toContainEqual({ region: "scotland", date: "2026-11-30", title: "St Andrew’s Day" });
  });

  it.each([
    ["GOV.UK is down", async () => { throw new TypeError("fetch failed"); }],
    ["GOV.UK answers 503", respond("Service Unavailable", 503)],
    ["the file isn't JSON", respond("<html>")],
    ["a region is missing", respond({ "england-and-wales": { events: [{ title: "x", date: "2032-01-01" }] } })],
  ])("%s: refuses and leaves the stored rows as they are", async (_, fetchImpl) => {
    const rowsBefore = await stored();
    await expect(refreshBankHolidays(admin, fetchImpl as typeof fetch)).rejects.toBeInstanceOf(BankHolidaysUnavailableError);
    expect(await stored()).toEqual(rowsBefore);
  });
});

describe("the weekly job (migration 0030)", () => {
  it("is scheduled and does nothing while the Vault secrets are missing", () => {
    const jobs = queryAsPostgres<{ schedule: string; command: string }>(`select schedule, command from cron.job where jobname = 'bank-holidays'`);
    expect(jobs).toEqual([{ schedule: "17 3 * * 1", command: "select private.request_bank_holidays_run()" }]);
    const [run] = queryAsPostgres<{ id: number | null }>(`select private.request_bank_holidays_run() as id`);
    expect(run.id).toBeNull();
  });

  it("its function can be run by neither anon nor authenticated", () => {
    const [fn] = queryAsPostgres<{ anon: boolean; authenticated: boolean; path: string }>(`
      select has_function_privilege('anon', p.oid, 'execute') as anon,
             has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
             array_to_string(p.proconfig, ',') as path
      from pg_proc p where p.oid = 'private.request_bank_holidays_run()'::regprocedure`);
    expect(fn).toEqual({ anon: false, authenticated: false, path: 'search_path=""' });
  });
});
