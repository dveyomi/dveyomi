import { beforeEach, describe, expect, it, vi } from "vitest";

const { loadBudgetView, loadSavingView, loadReviewStatus, loadUpcoming, loadDebts, redirect, getUserId } = vi.hoisted(() => ({
  loadDebts: vi.fn(async () => ({ debts: [], cleared: [] })),
  loadUpcoming: vi.fn(),
  loadBudgetView: vi.fn(),
  loadSavingView: vi.fn(),
  loadReviewStatus: vi.fn(),
  getUserId: vi.fn(async (): Promise<string | null> => "user-1"),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId }));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-11-21" }));
// What loadBudgetHome reads, and in which order, is budgetHome.db.test.ts.
vi.mock("@/lib/data/budgetHome", () => ({
  loadBudgetHome: vi.fn(async (...args: unknown[]) => {
    const view = await loadBudgetView(...args.slice(0, 2));
    const [saving, debts] = [await loadSavingView(...args.slice(0, 2)), await loadDebts()];
    if (!view.summary) return { view, saving, debts, current: null };
    return {
      view, saving, debts,
      current: { trips: [], tripBanner: null, review: await loadReviewStatus(...args), upcoming: await loadUpcoming(), inUse: new Set(["c1"]), startsShort: null },
    };
  }),
}));
vi.mock("@/lib/data/cover", () => ({ loadCoverablePence: async () => 0 }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect }));

import { BudgetContent } from "./BudgetContent";

const period = { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" };
const params = (tab?: string) => Promise.resolve(tab ? { tab } : {});

describe("BudgetContent", () => {
  beforeEach(() => {
    loadBudgetView.mockReset();
    loadSavingView.mockReset().mockResolvedValue({ funds: [], waiting: [] });
    loadReviewStatus.mockReset().mockResolvedValue({ pending: null, carried: [], nudgePence: null });
    loadUpcoming.mockReset().mockResolvedValue({ due: [], next: [], paid: [], hasRules: false });
    redirect.mockClear();
    getUserId.mockClear();
  });

  it("passes this budget's due and paid recurring payments to the Spending tab", async () => {
    loadBudgetView.mockResolvedValue({ period, summary: { categories: [] }, categories: [] });
    loadUpcoming.mockResolvedValue({
      due: [
        { ruleId: "a", name: "Gym", categoryId: "c", frequency: "monthly", date: "2026-11-25", pence: 3500 },
        { ruleId: "b", name: "Phone", categoryId: "c", frequency: "monthly", date: "2026-11-28", pence: 2000 },
      ],
      next: [],
      paid: [],
      hasRules: true,
    });
    const page = await BudgetContent({ searchParams: params() });
    expect(page.props.upcoming).toEqual({
      due: [
        { ruleId: "a", name: "Gym", categoryId: "c", frequency: "monthly", date: "2026-11-25", pence: 3500 },
        { ruleId: "b", name: "Phone", categoryId: "c", frequency: "monthly", date: "2026-11-28", pence: 2000 },
      ],
      paid: [],
      hasRules: true,
    });
  });

  it("sends a signed-out visitor to /login before loading anything", async () => {
    getUserId.mockResolvedValueOnce(null);
    await expect(BudgetContent({ searchParams: params() })).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(loadBudgetView).not.toHaveBeenCalled();
  });

  it("with no budget yet (A6, R118), Budget still opens: Saving and Debts work, Spending asks to set up", async () => {
    loadBudgetView.mockResolvedValue({ period, summary: null, categories: [] });
    const page = await BudgetContent({ searchParams: params("debts") });
    expect(redirect).not.toHaveBeenCalled();
    expect(loadBudgetView).toHaveBeenCalledWith({}, "2026-11-21");
    expect(page.type.name).toBe("NoBudgetOverview");
    expect(page.props).toMatchObject({ tab: "debts", saving: { funds: [], waiting: [] }, debts: { debts: [], cleared: [] }, today: "2026-11-21" });
  });

  it("renders the budget, on the tab the URL names", async () => {
    const summary = { categories: [] };
    loadBudgetView.mockResolvedValue({ period, summary, categories: [] });
    const saving = await BudgetContent({ searchParams: params("saving") });
    expect(saving.props).toMatchObject({ summary, tab: "saving", saving: { funds: [], waiting: [] }, today: "2026-11-21" });
    expect(loadSavingView).toHaveBeenCalledWith({}, "2026-11-21");
    const debts = await BudgetContent({ searchParams: params("debts") });
    expect(debts.props).toMatchObject({ tab: "debts", debts: { debts: [], cleared: [] } });
    const other = await BudgetContent({ searchParams: params("nonsense") });
    expect(other.props.tab).toBe("spending");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("passes the review status", async () => {
    const review = { pending: { periodId: "p", monthLabel: "October" }, carried: [], nudgePence: 25000 };
    loadReviewStatus.mockResolvedValue(review);
    loadBudgetView.mockResolvedValue({ period, summary: { categories: [] }, categories: [] });
    const page = await BudgetContent({ searchParams: Promise.resolve({}) });
    expect(page.props).toMatchObject({ review });
    expect(page.props.notice).toBeUndefined();
    expect(loadReviewStatus).toHaveBeenCalledWith({}, "2026-11-21", expect.objectContaining({ locale: "en-GB", currency: "GBP" }));
  });

  it("an old ?saved=1 or ?deleted=1 address shows no toast: the screen shows the result (TS1, R131)", async () => {
    loadBudgetView.mockResolvedValue({ period, summary: { categories: [] }, categories: [] });
    for (const sp of [{ saved: "1" }, { deleted: "1" }]) {
      const page = await BudgetContent({ searchParams: Promise.resolve(sp as { tab?: string }) });
      expect(page.props).not.toHaveProperty("notice");
    }
  });
});
