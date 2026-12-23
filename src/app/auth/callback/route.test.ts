// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const exchangeCodeForSession = vi.fn();
const periods = vi.fn();
const update = vi.fn();
const eq = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { exchangeCodeForSession },
    from: (table: string) =>
      table === "budget_periods"
        ? { select: () => ({ limit: periods }) }
        : {
            update: (row: unknown) => {
              update(row);
              return { eq };
            },
          },
  }),
}));

const call = (query: string, headers: Record<string, string> = {}) => GET(new NextRequest(`http://localhost:3000/auth/callback${query}`, { headers }));

describe("GET /auth/callback", () => {
  beforeEach(() => {
    exchangeCodeForSession.mockReset().mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    periods.mockReset().mockResolvedValue({ data: [{ id: "p" }], error: null });
    update.mockReset();
    eq.mockReset().mockResolvedValue({ error: null });
  });

  it("exchanges the code and goes to /budget by default", async () => {
    const res = await call("?code=abc");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(res.headers.get("location")).toBe("http://localhost:3000/budget");
  });

  it("goes to a same-origin next path", async () => {
    const res = await call("?code=abc&next=%2Fexpenses%3Fmonth%3D2026-11");
    expect(res.headers.get("location")).toBe("http://localhost:3000/expenses?month=2026-11");
  });

  it("ignores an off-site next", async () => {
    const res = await call("?code=abc&next=%2F%2Fevil.test");
    expect(res.headers.get("location")).toBe("http://localhost:3000/budget");
  });

  it("someone with no budget yet goes to setup (A1b), keeping the language picked on sign-in (A1a)", async () => {
    periods.mockResolvedValue({ data: [], error: null });
    const res = await call("?code=abc&next=%2Fexpenses", { cookie: "locale=zh-TW" });
    expect(res.headers.get("location")).toBe("http://localhost:3000/onboarding");
    expect(update).toHaveBeenCalledWith({ language: "zh-TW", currency: "GBP" });
    expect(eq).toHaveBeenCalledWith("user_id", "u1");
  });

  it("with no language picked, setup starts in the phone's, with its region's currency", async () => {
    periods.mockResolvedValue({ data: [], error: null });
    await call("?code=abc", { "accept-language": "zh-TW,zh;q=0.9" });
    expect(update).toHaveBeenCalledWith({ language: "zh-TW", currency: "TWD" });
  });

  it("returns to /login with an error when the code is missing", async () => {
    const res = await call("");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?error=signin");
  });

  it("returns to /login with an error when the exchange fails", async () => {
    exchangeCodeForSession.mockResolvedValue({ data: { user: null }, error: new Error("bad code") });
    const res = await call("?code=bad");
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?error=signin");
  });
});
