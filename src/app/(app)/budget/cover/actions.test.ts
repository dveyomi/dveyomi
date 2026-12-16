import { beforeEach, describe, expect, it, vi } from "vitest";

const { coverOverspend, redirect, getUserId, revalidatePath } = vi.hoisted(() => ({
  coverOverspend: vi.fn(),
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
vi.mock("@/lib/data/cover", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/cover")>()),
  coverOverspend,
}));

import { CategoryShortError, CoverChangedError } from "@/lib/data/cover";
import { InsufficientFundsError } from "@/lib/data/funds";
import { coverOverspendAction } from "./actions";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  coverOverspend.mockReset().mockResolvedValue(undefined);
  revalidatePath.mockReset();
  redirect.mockClear();
  getUserId.mockReset().mockResolvedValue("user-1");
});

describe("coverOverspendAction (D13)", () => {
  it("moves categories' money left and funds' savings in one go, then opens the budget", async () => {
    await expect(coverOverspendAction([{ categoryId: A, amountPence: 6570 }, { fundId: B, amountPence: 1850 }])).rejects.toThrow("NEXT_REDIRECT:/budget");
    expect(coverOverspend).toHaveBeenCalledWith({}, "2026-11-21", [
      { categoryId: A, amountPence: 6570 },
      { fundId: B, amountPence: 1850 },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses an empty, repeated or malformed list without moving anything", async () => {
    for (const bad of [
      [],
      [{ fundId: A, amountPence: 100 }, { fundId: A, amountPence: 200 }],
      [{ categoryId: A, amountPence: 100 }, { fundId: A, amountPence: 200 }],
      [{ fundId: "x", amountPence: 100 }],
      [{ categoryId: A, fundId: B, amountPence: 100 }],
      [{ fundId: A, amountPence: 0 }],
      "nope",
    ]) {
      expect(await coverOverspendAction(bad)).toEqual({ error: expect.any(String) });
    }
    expect(coverOverspend).not.toHaveBeenCalled();
  });

  it("says which source fell short; nothing has moved", async () => {
    coverOverspend.mockRejectedValueOnce(new InsufficientFundsError(5000));
    expect(await coverOverspendAction([{ fundId: A, amountPence: 7060 }])).toEqual({ error: "You can't withdraw more than the fund holds (£50.00)." });
    coverOverspend.mockRejectedValueOnce(new CategoryShortError(1160));
    expect(await coverOverspendAction([{ categoryId: A, amountPence: 2000 }])).toEqual({ error: "That category only has £11.60 left." });
    coverOverspend.mockRejectedValueOnce(new CoverChangedError());
    expect(await coverOverspendAction([{ categoryId: A, amountPence: 2000 }])).toEqual({ error: "The overspend has changed. Go back and try again." });
  });
});
