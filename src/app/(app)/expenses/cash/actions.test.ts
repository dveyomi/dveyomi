import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  saveCashWithdrawal: vi.fn(),
  loadWithdrawal: vi.fn(),
  fundCanPay: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId: async () => "user-1" }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-12-13" }));
vi.mock("@/lib/data/cash", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/cash")>()),
  saveCashWithdrawal: m.saveCashWithdrawal,
  loadWithdrawal: m.loadWithdrawal,
}));
vi.mock("@/lib/data/funds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/funds")>()),
  fundCanPay: m.fundCanPay,
}));

import { saveWithdrawalAction } from "./actions";

const POT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const W1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const raw = { date: "2026-12-13", currency: "TWD", localAmount: 500000, homeAmount: 12240, note: "" };

beforeEach(() => {
  m.saveCashWithdrawal.mockReset().mockResolvedValue(undefined);
  m.loadWithdrawal.mockReset().mockResolvedValue(null);
  m.fundCanPay.mockReset().mockResolvedValue({ ok: true });
});

describe("saveWithdrawalAction: Paid from a trip's pot", () => {
  it("refuses a pot that holds less than the cash, and says how much it holds", async () => {
    m.fundCanPay.mockResolvedValue({ ok: false, name: "Taiwan", balancePence: 0 });
    expect(await saveWithdrawalAction(null, { ...raw, fundId: POT })).toEqual({
      error: "Taiwan holds £0.00. Choose My monthly budget, or add money to Taiwan first.",
    });
    expect(m.fundCanPay).toHaveBeenCalledWith({}, POT, 12240, null);
    expect(m.saveCashWithdrawal).not.toHaveBeenCalled();
  });

  it("takes cash from the monthly budget without checking any pot", async () => {
    await expect(saveWithdrawalAction(null, { ...raw, fundId: null })).rejects.toThrow("NEXT_REDIRECT");
    expect(m.fundCanPay).not.toHaveBeenCalled();
    expect(m.saveCashWithdrawal).toHaveBeenCalled();
  });

  it("doesn't re-check an edit that keeps the pot it already came from", async () => {
    m.loadWithdrawal.mockResolvedValue({ id: W1, fundId: POT });
    m.fundCanPay.mockResolvedValue({ ok: false, name: "Taiwan", balancePence: 0 });
    await expect(saveWithdrawalAction(W1, { ...raw, note: "ATM", fundId: POT })).rejects.toThrow("NEXT_REDIRECT");
    expect(m.fundCanPay).not.toHaveBeenCalled();
  });
});
