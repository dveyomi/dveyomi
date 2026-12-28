import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { loadExpensesView } = vi.hoisted(() => ({ loadExpensesView: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId: async () => "user-1" }));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-12-21" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/data/expenses", () => ({ loadExpensesView }));
vi.mock("@/lib/data/recurring", () => ({ loadDetections: async () => [], loadUpcoming: async () => ({}) }));
vi.mock("@/lib/data/trips", () => ({ listTrips: async () => [], loadTripBanner: async () => null }));

import { ExpensesContent } from "./ExpensesContent";

const overview = (page: ReactElement<{ children: ReactElement[] }>) =>
  page.props.children.find((c) => (c?.type as { name?: string })?.name === "ExpensesOverview") as ReactElement<{ noBudget: boolean }>;

describe("ExpensesContent", () => {
  const loaded = (stored: { start: string; end: string }[]) => ({ transactions: [], payContext: { stored } });
  beforeEach(() => {
    loadExpensesView.mockReset();
  });

  it("with a budget, this budget by default", async () => {
    loadExpensesView.mockResolvedValue(loaded([{ start: "2026-11-24", end: "2026-12-23" }]));
    const page = await ExpensesContent({ searchParams: Promise.resolve({}) });
    expect(loadExpensesView).toHaveBeenCalledWith({}, "2026-12-21", { range: "period", month: null, needsBudget: true });
    expect(overview(page as never).props.noBudget).toBe(false);
  });

  it("before setup (A5, R118), asks for months until there is a budget (expenses.db.test.ts), and the overview knows", async () => {
    loadExpensesView.mockResolvedValue(loaded([]));
    const page = await ExpensesContent({ searchParams: Promise.resolve({ range: "period", month: "2026-11" }) });
    expect(loadExpensesView).toHaveBeenCalledWith({}, "2026-12-21", { range: "period", month: "2026-11", needsBudget: true });
    expect(overview(page as never).props.noBudget).toBe(true);
  });
});
