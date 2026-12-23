import { beforeEach, describe, expect, it, vi } from "vitest";

const { coverOverspend, moveMoneyToCategory, undoMoveMoneyToCategory, redirect, getUserId, revalidatePath } = vi.hoisted(() => ({
  coverOverspend: vi.fn(),
  moveMoneyToCategory: vi.fn(),
  undoMoveMoneyToCategory: vi.fn(),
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
  moveMoneyToCategory,
  undoMoveMoneyToCategory,
}));

import { CategoryShortError, CoverChangedError, MoveChangedError } from "@/lib/data/cover";
import { InsufficientFundsError } from "@/lib/data/funds";
import { coverOverspendAction, moveMoneyAction, undoMoveMoneyAction } from "./actions";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  coverOverspend.mockReset().mockResolvedValue(undefined);
  moveMoneyToCategory.mockReset();
  undoMoveMoneyToCategory.mockReset().mockResolvedValue(undefined);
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

const C = "33333333-3333-4333-8333-333333333333";

describe("moveMoneyAction (D13o) and its Undo (D1m)", () => {
  it("moves into one category and returns the move for the toast; it doesn't navigate itself", async () => {
    const moved = { moveId: C, categoryId: A, amountPence: 1240 };
    moveMoneyToCategory.mockResolvedValue(moved);
    expect(await moveMoneyAction(A, [{ categoryId: B, amountPence: 1240 }])).toEqual({ moved });
    expect(moveMoneyToCategory).toHaveBeenCalledWith({}, "2026-11-21", A, [{ categoryId: B, amountPence: 1240 }]);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("refuses the category itself as a source, a bad id or no parts, moving nothing", async () => {
    for (const [id, parts] of [[A, [{ categoryId: A, amountPence: 100 }]], ["grocery", [{ categoryId: B, amountPence: 100 }]], [A, []]] as const) {
      expect(await moveMoneyAction(id, parts)).toEqual({ error: expect.any(String) });
    }
    expect(moveMoneyToCategory).not.toHaveBeenCalled();
  });

  it("says when a source has less than asked", async () => {
    moveMoneyToCategory.mockRejectedValue(new CategoryShortError(6570));
    expect(await moveMoneyAction(A, [{ categoryId: B, amountPence: 9000 }])).toEqual({ error: "That category only has £65.70 left." });
  });

  it("Undo puts the move back, and says so on the screen when it can't", async () => {
    const moved = { moveId: C, categoryId: A, amountPence: 1240 };
    expect(await undoMoveMoneyAction(moved)).toBeUndefined();
    expect(undoMoveMoneyToCategory).toHaveBeenCalledWith({}, moved);
    undoMoveMoneyToCategory.mockRejectedValue(new MoveChangedError());
    expect(await undoMoveMoneyAction(moved)).toEqual({ error: "Your budget changed since, so this can't be undone." });
    expect(await undoMoveMoneyAction({ moveId: "x" })).toEqual({ error: expect.any(String) });
  });
});
