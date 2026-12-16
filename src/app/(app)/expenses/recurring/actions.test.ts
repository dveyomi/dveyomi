import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({
  pauseRule: vi.fn(),
  resumeRule: vi.fn(),
  skipNext: vi.fn(),
  cancelRule: vi.fn(),
  changePrice: vi.fn(),
  confirmOccurrence: vi.fn(),
  acceptDetection: vi.fn(),
  dismissDetection: vi.fn(),
  skipDate: vi.fn(),
  addEarly: vi.fn(),
  undoMakeRecurring: vi.fn(),
  undoDismissDetection: vi.fn(),
  saveRule: vi.fn(),
  deleteRule: vi.fn(),
  createRule: vi.fn(),
}));
const { getUserId, redirect, revalidatePath } = vi.hoisted(() => ({
  getUserId: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  revalidatePath: vi.fn(),
}));
const db = { tag: "db" };
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db, getUserId }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ revalidatePath }));
const NOW = vi.hoisted(() => new Date("2026-11-21T12:00:00Z"));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-11-21", getTimeZone: async () => "Europe/London", getNow: async () => NOW }));
vi.mock("@/lib/data/recurring", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/recurring")>()),
  ...data,
}));

import { NextAlreadyAddedError, RecurringChangedError, RuleNotFoundError } from "@/lib/data/recurring";
import {
  acceptDetectionAction,
  addEarlyAction,
  skipDateAction,
  cancelAction,
  changeAmountAction,
  confirmOccurrenceAction,
  dismissDetectionAction,
  pauseAction,
  resumeAction,
  skipNextAction,
  undoMakeRecurringAction,
  undoDismissDetectionAction,
  saveRuleAction,
  deleteRuleAction,
  createRuleAction,
} from "./actions";

const RULE = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  for (const fn of Object.values(data)) fn.mockReset().mockResolvedValue(undefined);
  getUserId.mockReset().mockResolvedValue("user-1");
  revalidatePath.mockReset();
});

describe("recurring actions", () => {
  it("send a signed-out caller to /login", async () => {
    getUserId.mockResolvedValue(null);
    await expect(pauseAction(RULE, "2026-12-01")).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(data.pauseRule).not.toHaveBeenCalled();
  });

  it("refuse a malformed id", async () => {
    for (const run of [() => resumeAction("x"), () => skipNextAction(1), () => cancelAction(null), () => confirmOccurrenceAction("x")]) {
      expect(await run()).toEqual({ error: expect.any(String) });
    }
    expect(data.resumeRule).not.toHaveBeenCalled();
  });

  it("pause until a real date after today", async () => {
    expect(await pauseAction(RULE, "2026-11-21")).toEqual({ error: "Choose a date after today." });
    expect(await pauseAction(RULE, "2026-02-30")).toEqual({ error: "Choose a date after today." });
    expect(await pauseAction(RULE, "2026-12-01")).toEqual({});
    // Payments already due are added first (in the user's zone, now), then it pauses.
    expect(data.pauseRule).toHaveBeenCalledWith(db, RULE, "2026-12-01", "Europe/London", NOW);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("skip next, resume and cancel (ends it today)", async () => {
    await skipNextAction(RULE);
    expect(data.skipNext).toHaveBeenCalledWith(db, RULE, "Europe/London", NOW);
    await resumeAction(RULE);
    expect(data.resumeRule).toHaveBeenCalledWith(db, RULE);
    await cancelAction(RULE);
    expect(data.cancelRule).toHaveBeenCalledWith(db, RULE, "2026-11-21");
  });

  it("change amount: 1p to £10m from a real date, today or later", async () => {
    expect(await changeAmountAction(RULE, "2026-12-01", 0)).toEqual({ error: expect.stringContaining("amount"), field: "amount" });
    expect(await changeAmountAction(RULE, "nope", 100)).toEqual({ error: expect.stringContaining("date"), field: "from" });
    expect(await changeAmountAction(RULE, "2026-11-20", 100)).toEqual({
      error: "Choose today or a later date. Past payments keep their amounts.",
      field: "from",
    });
    expect(data.changePrice).not.toHaveBeenCalled();
    expect(await changeAmountAction(RULE, "2026-11-21", 100)).toEqual({});
    expect(await changeAmountAction(RULE, "2026-12-01", 1299)).toEqual({});
    expect(data.changePrice).toHaveBeenCalledWith(db, RULE, "2026-12-01", 1299);
  });

  it("detection answers take a name key", async () => {
    expect(await acceptDetectionAction("")).toEqual({ error: expect.any(String) });
    await acceptDetectionAction("gym");
    expect(data.acceptDetection).toHaveBeenCalledWith(db, "gym", "2026-11-21");
    await dismissDetectionAction("gym");
    expect(data.dismissDetection).toHaveBeenCalledWith(db, "gym");
  });

  it("report a known failure in words, and log anything else", async () => {
    data.resumeRule.mockRejectedValueOnce(new RuleNotFoundError());
    expect(await resumeAction(RULE)).toEqual({ error: new RuleNotFoundError().message });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    data.resumeRule.mockRejectedValueOnce(new Error("offline"));
    expect(await resumeAction(RULE)).toEqual({ error: expect.stringContaining("couldn't") });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("add it now and skip this month take a rule and a date from today on", async () => {
    expect(await addEarlyAction("x", "2026-12-18")).toEqual({ error: expect.any(String) });
    expect(await skipDateAction(RULE, "not a date")).toEqual({ error: expect.any(String) });
    expect(await addEarlyAction(RULE, "2026-11-20")).toEqual({ error: "That date has passed." });
    expect(data.addEarly).not.toHaveBeenCalled();
    expect(await addEarlyAction(RULE, "2026-12-18")).toEqual({});
    expect(data.addEarly).toHaveBeenCalledWith(db, RULE, "2026-12-18", "2026-11-21");
    expect(await skipDateAction(RULE, "2026-11-21")).toEqual({});
    expect(data.skipDate).toHaveBeenCalledWith(db, RULE, "2026-11-21");
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("Yes, add it returns the new payment's id, for Undo (E6y)", async () => {
    data.acceptDetection.mockResolvedValueOnce(RULE);
    expect(await acceptDetectionAction("netflix")).toEqual({ ruleId: RULE });
  });

  it("Undo after Yes and after No (E6y, E6n)", async () => {
    expect(await undoMakeRecurringAction("x")).toEqual({ error: expect.any(String) });
    expect(await undoMakeRecurringAction(RULE)).toEqual({});
    expect(data.undoMakeRecurring).toHaveBeenCalledWith(db, RULE);
    data.undoMakeRecurring.mockRejectedValueOnce(new RecurringChangedError());
    expect(await undoMakeRecurringAction(RULE)).toEqual({ error: new RecurringChangedError().message });
    expect(await undoDismissDetectionAction("")).toEqual({ error: expect.any(String) });
    expect(await undoDismissDetectionAction("netflix")).toEqual({});
    expect(data.undoDismissDetection).toHaveBeenCalledWith(db, "netflix");
  });
});

const CAT = "22222222-2222-4222-8222-222222222222";
const FUND = "33333333-3333-4333-8333-333333333333";
const form = (over: Record<string, unknown> = {}) => ({
  name: " Netflix ",
  amountPence: 1099,
  categoryId: CAT,
  fundId: null,
  debtId: null,
  frequency: "monthly",
  nextDate: "2026-12-20",
  ...over,
});

describe("the payment screens' actions (E7, E8)", () => {
  it("Save checks every field and says which one is wrong", async () => {
    expect(await saveRuleAction(RULE, form({ name: "  " }))).toEqual({ error: "Enter a name for the payment.", field: "name" });
    expect(await saveRuleAction(RULE, form({ name: "x".repeat(51) }))).toEqual({ error: expect.stringContaining("50"), field: "name" });
    expect(await saveRuleAction(RULE, form({ amountPence: 0 }))).toEqual({ error: expect.stringContaining("amount"), field: "amount" });
    expect(await saveRuleAction(RULE, form({ nextDate: "2026-11-20" }))).toEqual({ error: "Choose today or a later date.", field: "next" });
    expect(await saveRuleAction(RULE, form({ frequency: "daily" }))).toEqual({ error: expect.any(String) });
    expect(await saveRuleAction(RULE, form({ categoryId: "x" }))).toEqual({ error: expect.any(String) });
    expect(await saveRuleAction("x", form())).toEqual({ error: expect.any(String) });
    expect(data.saveRule).not.toHaveBeenCalled();
  });

  it("Save sends the trimmed fields with today", async () => {
    expect(await saveRuleAction(RULE, form({ fundId: FUND }))).toEqual({});
    expect(data.saveRule).toHaveBeenCalledWith(db, {
      id: RULE,
      today: "2026-11-21",
      timezone: "Europe/London",
      now: NOW,
      name: "Netflix",
      categoryId: CAT,
      fundId: FUND,
      debtId: null,
      frequency: "monthly",
      nextDate: "2026-12-20",
      amountPence: 1099,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("Save says under Next payment when that date's payment was already added", async () => {
    data.saveRule.mockRejectedValue(new NextAlreadyAddedError());
    expect(await saveRuleAction(RULE, form())).toEqual({ error: "That payment has already been added. Choose a later date.", field: "next" });
    // The catch-up may have added payments before the refusal: the page shows them.
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("a refused Save still refreshes the page, for payments the catch-up added", async () => {
    data.saveRule.mockRejectedValue(new RecurringChangedError());
    expect(await saveRuleAction(RULE, form())).toEqual({ error: expect.any(String) });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("Delete ends or removes it as of today", async () => {
    expect(await deleteRuleAction("x")).toEqual({ error: expect.any(String) });
    expect(await deleteRuleAction(RULE)).toEqual({});
    expect(data.deleteRule).toHaveBeenCalledWith(db, RULE, "2026-11-21");
  });

  it("Add payment makes one from the next payment on (E8)", async () => {
    expect(await createRuleAction(form({ nextDate: "2026-11-20" }))).toEqual({ error: "Choose today or a later date.", field: "next" });
    expect(await createRuleAction(form())).toEqual({});
    expect(data.createRule).toHaveBeenCalledWith(db, {
      name: "Netflix",
      categoryId: CAT,
      fundId: null,
      frequency: "monthly",
      anchorDate: "2026-12-20",
      amountPence: 1099,
    });
  });
});
