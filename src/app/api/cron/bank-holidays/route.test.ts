// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { refreshBankHolidays, admin } = vi.hoisted(() => ({ refreshBankHolidays: vi.fn(), admin: {} }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => admin }));
vi.mock("@/lib/data/bankHolidays", async (original) => ({
  ...(await original<typeof import("@/lib/data/bankHolidays")>()),
  refreshBankHolidays,
}));

import { BankHolidaysUnavailableError } from "@/lib/data/bankHolidays";
import { POST } from "./route";

const call = (authorization?: string) =>
  POST(new Request("http://localhost:3000/api/cron/bank-holidays", { method: "POST", headers: authorization ? { authorization } : {} }));

describe("POST /api/cron/bank-holidays", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "s3cret-value");
    refreshBankHolidays.mockReset().mockResolvedValue(56);
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, "Bearer wrong", "s3cret-value", "Bearer s3cret-value-and-more"])("refuses %s with 401 and fetches nothing", async (authorization) => {
    expect((await call(authorization)).status).toBe(401);
    expect(refreshBankHolidays).not.toHaveBeenCalled();
  });

  it("refuses everyone when CRON_SECRET isn't set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect(refreshBankHolidays).not.toHaveBeenCalled();
  });

  it("saves GOV.UK's list with the server's account and says how many", async () => {
    const res = await call("Bearer s3cret-value");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ saved: 56 });
    expect(refreshBankHolidays).toHaveBeenCalledWith(admin, fetch);
  });

  it("answers 502 when GOV.UK can't be read, keeping the stored list", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    refreshBankHolidays.mockRejectedValueOnce(new BankHolidaysUnavailableError("GOV.UK answered 503"));
    const res = await call("Bearer s3cret-value");
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "unavailable" });
    error.mockRestore();
  });
});
