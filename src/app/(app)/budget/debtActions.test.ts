import { beforeEach, describe, expect, it, vi } from "vitest";

const { createDebt, updateDebt, setDebtRule, getUserId, revalidatePath, redirect } = vi.hoisted(() => ({
  createDebt: vi.fn(),
  updateDebt: vi.fn(),
  setDebtRule: vi.fn(),
  getUserId: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/data/debts", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/data/debts")>()), createDebt, updateDebt, setDebtRule }));

import { saveDebtAction } from "./debtActions";

const RULE = "0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const DEBT = "1f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const input = { name: "Credit card", owedPence: 98000, monthlyPence: 10000, payBy: null, icon: "credit-card", colour: "3" };

beforeEach(() => {
  vi.clearAllMocks();
  getUserId.mockResolvedValue("u1");
  createDebt.mockResolvedValue(DEBT);
});

describe("saveDebtAction (G5)", () => {
  it("links the recurring payment picked, after adding the debt", async () => {
    expect(await saveDebtAction(null, { ...input, ruleId: RULE })).toEqual({});
    expect(setDebtRule).toHaveBeenCalledWith({}, DEBT, RULE);
  });

  it("unlinks with None, and leaves the link alone when the form doesn't say", async () => {
    await saveDebtAction(DEBT, { ...input, ruleId: null });
    expect(setDebtRule).toHaveBeenCalledWith({}, DEBT, null);
    setDebtRule.mockClear();
    await saveDebtAction(DEBT, input);
    expect(setDebtRule).not.toHaveBeenCalled();
  });

  it("refuses a rule that isn't an id", async () => {
    expect((await saveDebtAction(null, { ...input, ruleId: "x" })).error).toBeTruthy();
    expect(createDebt).not.toHaveBeenCalled();
  });
});
