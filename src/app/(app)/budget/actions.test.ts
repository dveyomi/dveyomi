import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({
  saveCategory: vi.fn(),
  deleteCategory: vi.fn(),
  removeCategoryFromBudget: vi.fn(),
  undoRemoveCategoryFromBudget: vi.fn(),
  spentThisBudget: vi.fn(),
  raiseBudget: vi.fn(),
  getUserId: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId: data.getUserId }));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-11-21" }));
vi.mock("next/navigation", () => ({ redirect: data.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data/budgetEdit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/budgetEdit")>()),
  saveCategory: data.saveCategory,
  deleteCategory: data.deleteCategory,
  removeCategoryFromBudget: data.removeCategoryFromBudget,
  undoRemoveCategoryFromBudget: data.undoRemoveCategoryFromBudget,
  spentThisBudget: data.spentThisBudget,
}));

vi.mock("@/lib/data/review", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/review")>()),
  raiseBudget: data.raiseBudget,
}));

import { BudgetChangedError, CategoryInUseError, NameTakenError } from "@/lib/data/budgetEdit";
import { deleteCategoryAction, removeCategoryFromBudgetAction, saveCategoryAction, undoRemoveCategoryFromBudgetAction } from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";

describe("category actions", () => {
  beforeEach(() => {
    for (const f of [data.saveCategory, data.deleteCategory, data.removeCategoryFromBudget, data.undoRemoveCategoryFromBudget, data.raiseBudget]) f.mockReset().mockResolvedValue(undefined);
    data.spentThisBudget.mockReset().mockResolvedValue(31243);
    data.getUserId.mockReset().mockResolvedValue("user-1");
  });

  const input = { name: "  Pets ", kind: "want", icon: "heart", colour: "3" };

  it("a new category is saved with no budget when none is given, then the budget opens (D4 → D1)", async () => {
    data.saveCategory.mockResolvedValue("new-id");
    await expect(saveCategoryAction(null, { ...input, budgetPence: null })).rejects.toThrow(/^NEXT_REDIRECT:\/budget$/);
    expect(data.saveCategory).toHaveBeenCalledWith({}, null, { name: "Pets", kind: "want", icon: "heart", colour: "3" });
    expect(data.raiseBudget).not.toHaveBeenCalled();
    expect(data.removeCategoryFromBudget).not.toHaveBeenCalled();
  });

  it("a budget amount is set for this budget and the ones after it", async () => {
    data.saveCategory.mockResolvedValue("new-id");
    await expect(saveCategoryAction(null, { ...input, budgetPence: 4500 })).rejects.toThrow(/^NEXT_REDIRECT:\/budget$/);
    expect(data.raiseBudget).toHaveBeenCalledWith({}, "2026-11-21", "new-id", 4500);
  });

  it("an edit with the budget cleared takes it out of this budget on (remove_category_from_budget, R138)", async () => {
    data.saveCategory.mockResolvedValue(ID);
    await expect(saveCategoryAction(ID, { ...input, budgetPence: null })).rejects.toThrow(/^NEXT_REDIRECT:\/budget$/);
    expect(data.removeCategoryFromBudget).toHaveBeenCalledWith({}, "2026-11-21", ID);
  });

  it("an edit with the budget cleared on a category already out of the budget still saves", async () => {
    data.saveCategory.mockResolvedValue(ID);
    data.removeCategoryFromBudget.mockRejectedValue(new BudgetChangedError());
    await expect(saveCategoryAction(ID, { ...input, budgetPence: null })).rejects.toThrow(/^NEXT_REDIRECT:\/budget$/);
  });

  it.each([["a negative budget", -1], ["a budget over £10m", 1_000_000_001], ["a budget in fractions of a penny", 1.5], ["a budget that isn't a number", "12"]])(
    "refuses %s",
    async (_, budgetPence) => {
      expect(await saveCategoryAction(ID, { ...input, budgetPence })).toEqual({ error: expect.any(String) });
      expect(data.saveCategory).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["a blank name", ID, { ...input, name: "  " }],
    ["a name over 50 characters", ID, { ...input, name: "x".repeat(51) }],
    ["a malformed id", "travel", input],
    ["an unknown kind", ID, { ...input, kind: "maybe" }],
    ["an unknown icon", ID, { ...input, icon: "dragon" }],
    ["an unknown colour", ID, { ...input, colour: "9" }],
  ])("refuses %s and saves nothing", async (_, id, value) => {
    expect(await saveCategoryAction(id, value)).toEqual({ error: expect.any(String) });
    expect(data.saveCategory).not.toHaveBeenCalled();
  });

  it("returns a taken name as a message", async () => {
    data.saveCategory.mockRejectedValue(new NameTakenError("Rent"));
    expect(await saveCategoryAction(null, { ...input, name: "rent" })).toEqual({ error: "You already have a category called Rent." });
  });

  it("delete goes to the budget with a confirmation, or explains a category in use", async () => {
    await expect(deleteCategoryAction(ID)).rejects.toThrow(/^NEXT_REDIRECT:\/budget$/);
    expect(data.deleteCategory).toHaveBeenCalledWith({}, "2026-11-21", ID);
    data.deleteCategory.mockRejectedValue(new CategoryInUseError());
    expect(await deleteCategoryAction(ID)).toEqual({ error: expect.stringMatching(/in use/) });
  });

  it("Remove from budget (D1r) applies from this budget, for the server's today, and returns what Undo needs and what it spent", async () => {
    const removed = { categoryId: ID, allocations: [{ periodId: ID, amountPence: 40000 }] };
    data.removeCategoryFromBudget.mockResolvedValue(removed);
    expect(await removeCategoryFromBudgetAction(ID)).toEqual({ removed, spentPence: 31243 });
    expect(data.removeCategoryFromBudget).toHaveBeenCalledWith({}, "2026-11-21", ID);
    expect(data.spentThisBudget).toHaveBeenCalledWith({}, "2026-11-21", ID);
  });

  it("Remove from budget says so when the category was already removed", async () => {
    data.removeCategoryFromBudget.mockRejectedValue(new BudgetChangedError());
    expect(await removeCategoryFromBudgetAction(ID)).toEqual({ error: "This budget changed in another tab. Reload and try again." });
    expect(await removeCategoryFromBudgetAction("travel")).toEqual({ error: expect.any(String) });
  });

  it("Undo puts back exactly what was taken, checking the input", async () => {
    const removed = { categoryId: ID, allocations: [{ periodId: ID, amountPence: 40000 }] };
    expect(await undoRemoveCategoryFromBudgetAction(removed)).toBeUndefined();
    expect(data.undoRemoveCategoryFromBudget).toHaveBeenCalledWith({}, removed);
    for (const bad of [null, { categoryId: "x", allocations: [] }, { categoryId: ID, allocations: [{ periodId: ID, amountPence: -1 }] }, { categoryId: ID, allocations: "no" }]) {
      expect(await undoRemoveCategoryFromBudgetAction(bad)).toEqual({ error: expect.any(String) });
    }
    data.undoRemoveCategoryFromBudget.mockRejectedValue(new BudgetChangedError());
    expect(await undoRemoveCategoryFromBudgetAction(removed)).toEqual({ error: "This budget changed in another tab. Reload and try again." });
  });

  it("sends signed-out callers to /login", async () => {
    data.getUserId.mockResolvedValue(null);
    await expect(saveCategoryAction(ID, input)).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(deleteCategoryAction(ID)).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(removeCategoryFromBudgetAction(ID)).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(undoRemoveCategoryFromBudgetAction({ categoryId: ID, allocations: [] })).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(data.deleteCategory).not.toHaveBeenCalled();
  });
});
