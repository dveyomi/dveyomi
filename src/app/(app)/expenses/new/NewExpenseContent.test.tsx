import { describe, expect, it, vi } from "vitest";
import { isValidElement } from "react";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getUserId: vi.fn(async () => "u1"), createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/today", () => ({ getToday: vi.fn(async () => "2026-12-23") }));
vi.mock("@/lib/data/transactions", () => ({
  loadExpenseOptions: vi.fn(async () => ({ categories: [], funds: [] })),
  loadCategoryHints: vi.fn(async () => []),
}));
vi.mock("@/lib/data/trips", () => ({ listTrips: vi.fn(async () => []) }));
vi.mock("@/lib/data/cash", () => ({ loadCashSources: vi.fn(async () => []) }));
vi.mock("@/lib/data/debts", () => ({ loadDebts: vi.fn(async () => ({ debts: [] })), debtOptions: vi.fn(() => []) }));
vi.mock("@/lib/data/recurring", () => ({ loadUpcoming: vi.fn(async () => ({ due: [], next: [] })) }));
vi.mock("@/lib/data/budget", () => ({ loadBudgetView: vi.fn(async () => ({ summary: null })) }));
vi.mock("../actions", () => ({ addAnotherExpenseAction: vi.fn(), removeExpenseAction: vi.fn(), saveExpenseAction: vi.fn() }));

import { NewExpenseContent, entryKey } from "./NewExpenseContent";

describe("Add expense opened from a link", () => {
  it("gives each link its own key, so a kept screen never shows the last visit's date", () => {
    expect(entryKey({ date: "2026-12-20" })).not.toBe(entryKey({ date: "2026-12-21" }));
    expect(entryKey({})).not.toBe(entryKey({ date: "2026-12-21" }));
    expect(entryKey({ category: "c1" })).not.toBe(entryKey({ category: "c2" }));
    expect(entryKey({ trip: "t1", date: "2026-12-03" })).not.toBe(entryKey({ trip: "t1" }));
    expect(entryKey({ entry: "saving", fund: "f1" })).not.toBe(entryKey({ entry: "saving", fund: "f2" }));
  });

  it("the same link keeps the same key", () => {
    expect(entryKey({ date: "2026-12-21", returnTo: "/expenses" })).toBe(entryKey({ returnTo: "/expenses", date: "2026-12-21" }));
  });

  it("the screen is keyed by its link", async () => {
    const el = await NewExpenseContent({ searchParams: Promise.resolve({ date: "2026-12-21" }) });
    expect(isValidElement(el)).toBe(true);
    // Inside FreshAfterSave.
    expect(el.props.children.key).toBe(entryKey({ date: "2026-12-21" }));
  });
});
