import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({
  saveCategory: vi.fn(),
  deleteCategory: vi.fn(),
  removeFromBudget: vi.fn(),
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
  removeFromBudget: data.removeFromBudget,
}));

import { CategoryInUseError, NameTakenError } from "@/lib/data/budgetEdit";
import { deleteCategoryAction, removeFromBudgetAction, saveCategoryAction } from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";

describe("category actions", () => {
  beforeEach(() => {
    for (const f of [data.saveCategory, data.deleteCategory, data.removeFromBudget]) f.mockReset().mockResolvedValue(undefined);
    data.getUserId.mockReset().mockResolvedValue("user-1");
  });

  const input = { name: "  Pets ", kind: "want", icon: "heart", colour: "3" };

  it("a new category is saved, then Edit budget opens on it to give it an amount", async () => {
    data.saveCategory.mockResolvedValue("new-id");
    await expect(saveCategoryAction(null, input)).rejects.toThrow("NEXT_REDIRECT:/budget/edit?category=new-id");
    expect(data.saveCategory).toHaveBeenCalledWith({}, null, { name: "Pets", kind: "want", icon: "heart", colour: "3" });
  });

  it("an edit is saved and goes back to the category", async () => {
    data.saveCategory.mockResolvedValue(ID);
    await expect(saveCategoryAction(ID, input)).rejects.toThrow(`NEXT_REDIRECT:/budget/${ID}`);
  });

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
    await expect(deleteCategoryAction(ID)).rejects.toThrow("NEXT_REDIRECT:/budget?deleted=1");
    expect(data.deleteCategory).toHaveBeenCalledWith({}, "2026-11-21", ID);
    data.deleteCategory.mockRejectedValue(new CategoryInUseError());
    expect(await deleteCategoryAction(ID)).toEqual({ error: expect.stringMatching(/in use/) });
  });

  it("remove from budget applies from this period, for the server's today", async () => {
    expect(await removeFromBudgetAction(ID)).toBeUndefined();
    expect(data.removeFromBudget).toHaveBeenCalledWith({}, "2026-11-21", ID, "this");
  });

  it("sends signed-out callers to /login", async () => {
    data.getUserId.mockResolvedValue(null);
    await expect(saveCategoryAction(ID, input)).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(deleteCategoryAction(ID)).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(removeFromBudgetAction(ID)).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(data.deleteCategory).not.toHaveBeenCalled();
  });
});
