import { beforeEach, describe, expect, it, vi } from "vitest";

const { completeSetup, redirect, getUserId, setCookie } = vi.hoisted(() => ({
  completeSetup: vi.fn(),
  getUserId: vi.fn(),
  setCookie: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId }));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-12-21" }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: setCookie, get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/data/setup", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/data/setup")>()), completeSetup }));

import { AlreadyOnboardedError } from "@/lib/data/onboarding";
import { finishSetup } from "./actions";

const valid = {
  pay: { schedule: "monthly_date", startDay: 24, anchor: null },
  currency: "EUR",
  incomePence: 428623,
  categories: [{ name: "Grocery", kind: "need" }],
  fund: null,
};

describe("finishSetup", () => {
  beforeEach(() => {
    completeSetup.mockReset().mockResolvedValue(undefined);
    getUserId.mockReset().mockResolvedValue("user-1");
    setCookie.mockReset();
  });

  it("saves for today on the server, remembers the currency, and opens Expenses (A4)", async () => {
    await expect(finishSetup(valid, false)).rejects.toThrow("NEXT_REDIRECT:/expenses");
    expect(completeSetup).toHaveBeenCalledWith({}, "user-1", valid, "2026-12-21");
    expect(setCookie).toHaveBeenCalledWith("currency", "EUR", expect.anything());
  });

  it("after Set up later (A7) it opens Budget", async () => {
    await expect(finishSetup(valid, true)).rejects.toThrow("NEXT_REDIRECT:/budget");
  });

  it("returns the check's words and saves nothing for bad input", async () => {
    expect(await finishSetup({ ...valid, incomePence: 0 }, false)).toEqual({ error: "Add how much comes in each payday." });
    expect(completeSetup).not.toHaveBeenCalled();
  });

  it("a repeat after it was saved still opens the budget", async () => {
    completeSetup.mockRejectedValue(new AlreadyOnboardedError());
    await expect(finishSetup(valid, false)).rejects.toThrow("NEXT_REDIRECT:/expenses");
  });

  it("explains a failed save", async () => {
    completeSetup.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await finishSetup(valid, false)).toEqual({ error: "We couldn't set up your budget. Check your connection and try again." });
  });

  it("sends signed-out callers to sign in", async () => {
    getUserId.mockResolvedValue(null);
    await expect(finishSetup(valid, false)).rejects.toThrow("NEXT_REDIRECT:/login?next=/onboarding");
  });
});
