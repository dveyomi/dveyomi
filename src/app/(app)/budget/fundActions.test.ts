import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = vi.hoisted(() => ({ value: undefined as string | undefined, set: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookieStore.value === undefined ? undefined : { value: cookieStore.value }), set: cookieStore.set }),
}));
const { deleteFund } = vi.hoisted(() => ({ deleteFund: vi.fn() }));
const { confirmSavingsSplit, createFund, updateFund, addMoneyToFund, undoAddMoneyToFund, undoFundChange, withdrawFromFund, moveBetweenFunds, redirect, getUserId, revalidatePath } = vi.hoisted(() => ({
  undoFundChange: vi.fn(),
  withdrawFromFund: vi.fn(),
  moveBetweenFunds: vi.fn(),
  confirmSavingsSplit: vi.fn(),
  createFund: vi.fn(),
  updateFund: vi.fn(),
  addMoneyToFund: vi.fn(),
  undoAddMoneyToFund: vi.fn(),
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
  confirmSavingsSplit,
  createFund,
  updateFund,
  addMoneyToFund,
  undoAddMoneyToFund,
  undoFundChange,
  withdrawFromFund,
  moveBetweenFunds,
  deleteFund,
}));

import {
  FundChangeGoneError,
  FundNameTakenError,
  FundNotFoundError,
  InsufficientFundsError,
  SameFundError,
  SavingsAlreadyMovedError,
  SplitTotalError,
} from "@/lib/data/funds";
import { FundNotEmptyError } from "@/lib/data/funds";
import { addToFundAction, deleteFundAction, keepFundAction, confirmSavingsAction, undoAddToFundAction, undoFundChangeAction, moveBetweenFundsAction, saveFundAction, withdrawFromFundAction } from "./fundActions";

const PERIOD = "33333333-3333-4333-8333-333333333333";
const FUND = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  for (const f of [confirmSavingsSplit, createFund, updateFund, addMoneyToFund, undoAddMoneyToFund, undoFundChange, withdrawFromFund, moveBetweenFunds, revalidatePath]) f.mockReset();
  getUserId.mockReset().mockResolvedValue("user-1");
});

describe("confirmSavingsAction", () => {
  it("confirms the checked split dated the server's today and refreshes, with the id Undo needs (F6)", async () => {
    confirmSavingsSplit.mockResolvedValue("undo-1");
    expect(await confirmSavingsAction(PERIOD, [{ fundId: FUND, amountPence: 30000 }])).toEqual({ undoId: "undo-1" });
    expect(confirmSavingsSplit).toHaveBeenCalledWith({}, PERIOD, [{ fundId: FUND, amountPence: 30000 }], "2026-11-21");
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("sends a signed-out user to log in", async () => {
    getUserId.mockResolvedValue(null);
    await expect(confirmSavingsAction(PERIOD, [])).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("refuses a malformed period or split without calling the database", async () => {
    expect(await confirmSavingsAction("x", [{ fundId: FUND, amountPence: 1 }])).toEqual({ error: expect.any(String) });
    expect(await confirmSavingsAction(PERIOD, [{ fundId: FUND, amountPence: -1 }])).toEqual({ error: expect.any(String) });
    expect(confirmSavingsSplit).not.toHaveBeenCalled();
  });

  it.each([new SplitTotalError(), new SavingsAlreadyMovedError(), new FundNotFoundError(), new FundNameTakenError()])(
    "returns %s's message",
    async (e) => {
      confirmSavingsSplit.mockRejectedValue(e);
      expect(await confirmSavingsAction(PERIOD, [{ fundId: FUND, amountPence: 1 }])).toEqual({ error: e.message });
    },
  );

  it("hides an unexpected failure behind a retry message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    confirmSavingsSplit.mockRejectedValue(new Error("boom"));
    expect(await confirmSavingsAction(PERIOD, [{ fundId: FUND, amountPence: 1 }])).toEqual({
      error: expect.stringContaining("try again"),
    });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("saveFundAction", () => {
  it("creates a fund when no id is given", async () => {
    expect(await saveFundAction(null, { name: " Car ", targetPence: 500000, targetDate: "" })).toEqual({});
    expect(createFund).toHaveBeenCalledWith({}, { name: "Car", targetPence: 500000, targetDate: null });
  });

  it("updates the fund given", async () => {
    expect(await saveFundAction(FUND, { name: "Car", targetPence: 0, targetDate: "2027-01-31" })).toEqual({});
    expect(updateFund).toHaveBeenCalledWith({}, FUND, { name: "Car", targetPence: null, targetDate: "2027-01-31" });
  });

  it("returns the field of a problem", async () => {
    expect(await saveFundAction(null, { name: "" })).toEqual({ error: expect.any(String), field: "name" });
    createFund.mockRejectedValue(new FundNameTakenError("Car"));
    expect(await saveFundAction(null, { name: "Car" })).toEqual({ error: "You already have a fund called Car.", field: "name" });
  });

  it("refuses a malformed id", async () => {
    expect(await saveFundAction("x", { name: "Car" })).toEqual({ error: expect.any(String) });
    expect(updateFund).not.toHaveBeenCalled();
  });
});

describe("addToFundAction", () => {
  it("takes the money from this month's spending money, dated as checked, and refreshes", async () => {
    const raw = { amountPence: 5000, date: "2026-11-21", note: " Gift ", source: "spending" };
    addMoneyToFund.mockResolvedValue("add-1");
    expect(await addToFundAction(FUND, raw)).toEqual({ id: "add-1" });
    expect(addMoneyToFund).toHaveBeenCalledWith({}, "2026-11-21", FUND, { kind: "contribution", amountPence: 5000, date: "2026-11-21", note: "Gift" }, "spending");
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("records money you already had as fund-only", async () => {
    addMoneyToFund.mockResolvedValue("add-2");
    expect(await addToFundAction(FUND, { amountPence: 5000, date: "2026-11-20", source: "elsewhere" })).toEqual({ id: "add-2" });
    expect(addMoneyToFund).toHaveBeenCalledWith({}, "2026-11-21", FUND, { kind: "contribution", amountPence: 5000, date: "2026-11-20", note: null }, "elsewhere");
  });

  it("asks where the money comes from when that is missing", async () => {
    expect(await addToFundAction(FUND, { amountPence: 5000, date: "2026-11-21" })).toEqual({ error: "Choose where the money comes from." });
    expect(addMoneyToFund).not.toHaveBeenCalled();
  });

  it("refuses a future date with its field", async () => {
    expect(await addToFundAction(FUND, { amountPence: 5000, date: "2026-11-22", source: "spending" })).toEqual({
      error: expect.any(String),
      field: "date",
    });
  });

  it("says when the fund isn't the user's", async () => {
    addMoneyToFund.mockRejectedValue(new FundNotFoundError());
    expect(await addToFundAction(FUND, { amountPence: 5000, date: "2026-11-21", source: "spending" })).toEqual({ error: expect.any(String) });
  });
});

describe("undoAddToFundAction (R132's Undo)", () => {
  it("takes the addition back out and refreshes", async () => {
    expect(await undoAddToFundAction("33333333-3333-4333-8333-333333333333")).toEqual({});
    expect(undoAddMoneyToFund).toHaveBeenCalledWith({}, "33333333-3333-4333-8333-333333333333");
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("refuses an id that isn't one", async () => {
    expect(await undoAddToFundAction("nope")).toEqual({ error: expect.any(String) });
    expect(undoAddMoneyToFund).not.toHaveBeenCalled();
  });
});

const OTHER = "22222222-2222-4222-8222-222222222222";

describe("undoFundChangeAction (Undo on a withdrawal's, a move's and Move to funds' toast)", () => {
  it("puts the money back and refreshes", async () => {
    expect(await undoFundChangeAction(OTHER)).toEqual({});
    expect(undoFundChange).toHaveBeenCalledWith({}, OTHER);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("says when the money has moved on since", async () => {
    undoFundChange.mockRejectedValue(new FundChangeGoneError());
    expect(await undoFundChangeAction(OTHER)).toEqual({ error: "That money has moved since, so this can't be undone." });
  });

  it("refuses an id that isn't one", async () => {
    expect(await undoFundChangeAction("nope")).toEqual({ error: expect.any(String) });
    expect(undoFundChange).not.toHaveBeenCalled();
  });
});

describe("withdrawFromFundAction", () => {
  it("withdraws into this month's spending money, dated as checked, and refreshes", async () => {
    const raw = { amountPence: 10000, date: "2026-11-21", note: " Car ", destination: "spending" };
    withdrawFromFund.mockResolvedValue("undo-2");
    expect(await withdrawFromFundAction(FUND, raw)).toEqual({ undoId: "undo-2" });
    expect(withdrawFromFund).toHaveBeenCalledWith(
      {},
      "2026-11-21",
      FUND,
      { kind: "withdrawal", amountPence: 10000, date: "2026-11-21", note: "Car" },
      "spending",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("just takes it out", async () => {
    withdrawFromFund.mockResolvedValue("undo-3");
    expect(await withdrawFromFundAction(FUND, { amountPence: 100, date: "2026-11-21", destination: "out" })).toEqual({ undoId: "undo-3" });
    expect(withdrawFromFund).toHaveBeenCalledWith({}, "2026-11-21", FUND, expect.anything(), "out");
  });

  it("refuses an unknown destination, fund or amount without calling the database", async () => {
    expect(await withdrawFromFundAction(FUND, { amountPence: 100, date: "2026-11-21", destination: "bank" })).toEqual({ error: expect.any(String) });
    expect(await withdrawFromFundAction("x", { amountPence: 100, date: "2026-11-21", destination: "out" })).toEqual({ error: expect.any(String) });
    expect(await withdrawFromFundAction(FUND, { amountPence: 0, date: "2026-11-21", destination: "out" })).toEqual({
      error: expect.any(String),
      field: "amount",
    });
    expect(withdrawFromFund).not.toHaveBeenCalled();
  });

  it("puts a refusal for the balance on the amount", async () => {
    withdrawFromFund.mockRejectedValue(new InsufficientFundsError(10000));
    expect(await withdrawFromFundAction(FUND, { amountPence: 20000, date: "2026-11-21", destination: "spending" })).toEqual({
      error: "You can't withdraw more than the fund holds (£100.00).",
      field: "amount",
    });
  });

  it("sends a signed-out user to log in", async () => {
    getUserId.mockResolvedValue(null);
    await expect(withdrawFromFundAction(FUND, {})).rejects.toThrow("NEXT_REDIRECT:/login");
  });
});

describe("moveBetweenFundsAction", () => {
  it("moves the checked amount and refreshes", async () => {
    moveBetweenFunds.mockResolvedValue("undo-4");
    expect(await moveBetweenFundsAction(FUND, OTHER, { amountPence: 5000, date: "2026-11-21", note: "" })).toEqual({ undoId: "undo-4" });
    expect(moveBetweenFunds).toHaveBeenCalledWith({}, FUND, OTHER, { amountPence: 5000, date: "2026-11-21", note: null });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses a malformed fund or amount without calling the database", async () => {
    expect(await moveBetweenFundsAction(FUND, "x", { amountPence: 5000, date: "2026-11-21" })).toEqual({ error: expect.any(String) });
    expect(await moveBetweenFundsAction(FUND, OTHER, { amountPence: -1, date: "2026-11-21" })).toEqual({
      error: expect.any(String),
      field: "amount",
    });
    expect(moveBetweenFunds).not.toHaveBeenCalled();
  });

  it("explains each refusal", async () => {
    moveBetweenFunds.mockRejectedValueOnce(new InsufficientFundsError(23000));
    expect(await moveBetweenFundsAction(FUND, OTHER, { amountPence: 50000, date: "2026-11-21" })).toEqual({
      error: "You can't move more than this fund holds (£230.00).",
      field: "amount",
    });
    moveBetweenFunds.mockRejectedValueOnce(new SameFundError());
    expect(await moveBetweenFundsAction(FUND, FUND, { amountPence: 100, date: "2026-11-21" })).toEqual({
      error: "Choose a different fund to move the money to.",
      field: "to",
    });
    moveBetweenFunds.mockRejectedValueOnce(new FundNotFoundError());
    expect(await moveBetweenFundsAction(FUND, OTHER, { amountPence: 100, date: "2026-11-21" })).toEqual({
      error: "That fund wasn't found. Reload the page and try again.",
    });
  });
});

describe("deleteFundAction (F2)", () => {
  it("deletes an empty fund and refreshes", async () => {
    deleteFund.mockReset().mockResolvedValue(undefined);
    expect(await deleteFundAction(FUND)).toEqual({});
    expect(deleteFund).toHaveBeenCalledWith({}, "2026-11-21", FUND);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("says why a fund that holds money stays", async () => {
    deleteFund.mockReset().mockRejectedValue(new FundNotEmptyError());
    expect(await deleteFundAction(FUND)).toEqual({ error: expect.any(String) });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("keepFundAction (T1f)", () => {
  it("adds the fund to the kept cookie, keeping the ones before", async () => {
    cookieStore.value = "22222222-2222-4222-8222-222222222222";
    cookieStore.set.mockReset();
    await keepFundAction(FUND);
    expect(cookieStore.set).toHaveBeenCalledWith("pocket-kept-funds", `22222222-2222-4222-8222-222222222222.${FUND}`, expect.any(Object));
  });

  it("ignores anything that isn't an id", async () => {
    cookieStore.set.mockReset();
    await keepFundAction("x; drop");
    expect(cookieStore.set).not.toHaveBeenCalled();
  });
});
