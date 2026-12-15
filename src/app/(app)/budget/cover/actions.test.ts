import { beforeEach, describe, expect, it, vi } from "vitest";

const { withdrawFromFund, redirect, getUserId, revalidatePath } = vi.hoisted(() => ({
  withdrawFromFund: vi.fn(),
  getUserId: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-11-21" }));
vi.mock("@/lib/data/funds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/funds")>()),
  withdrawFromFund,
}));

import { InsufficientFundsError } from "@/lib/data/funds";
import { coverOverspendAction } from "./actions";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  withdrawFromFund.mockReset().mockResolvedValue(undefined);
  revalidatePath.mockReset();
  redirect.mockClear();
  getUserId.mockReset().mockResolvedValue("user-1");
});

describe("coverOverspendAction (D13)", () => {
  it("takes each fund's share into this budget's spending money, then opens the budget", async () => {
    await expect(coverOverspendAction([{ fundId: A, amountPence: 7060 }, { fundId: B, amountPence: 1360 }])).rejects.toThrow("NEXT_REDIRECT:/budget");
    expect(withdrawFromFund).toHaveBeenCalledWith({}, "2026-11-21", A, { kind: "withdrawal", amountPence: 7060, date: "2026-11-21", note: null }, "spending");
    expect(withdrawFromFund).toHaveBeenCalledWith({}, "2026-11-21", B, { kind: "withdrawal", amountPence: 1360, date: "2026-11-21", note: null }, "spending");
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses an empty, repeated or malformed list without moving anything", async () => {
    for (const bad of [[], [{ fundId: A, amountPence: 100 }, { fundId: A, amountPence: 200 }], [{ fundId: "x", amountPence: 100 }], [{ fundId: A, amountPence: 0 }], "nope"]) {
      expect(await coverOverspendAction(bad)).toEqual({ error: expect.any(String) });
    }
    expect(withdrawFromFund).not.toHaveBeenCalled();
  });

  it("says when a fund holds less than asked", async () => {
    withdrawFromFund.mockRejectedValueOnce(new InsufficientFundsError(5000));
    expect(await coverOverspendAction([{ fundId: A, amountPence: 7060 }])).toEqual({ error: "You can't withdraw more than the fund holds (£50.00)." });
  });

  it("after a fund runs short, says what the earlier funds already moved", async () => {
    withdrawFromFund.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new InsufficientFundsError(1000));
    expect(await coverOverspendAction([{ fundId: A, amountPence: 7060 }, { fundId: B, amountPence: 1360 }])).toEqual({
      error: "You can't withdraw more than the fund holds (£10.00). £70.60 from your other funds is already in this budget.",
    });
  });
});
