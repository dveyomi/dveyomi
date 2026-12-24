import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BudgetSummary, CategoryFigure, Period } from "@/lib/calc";
import type { SavingView } from "@/lib/data/funds";
import type { CategoryRow } from "@/lib/data/types";

// Task 8c: the Budget tab redone to the 21 Dec boards (changes-2026-12-21.md rows 1–10).

const actions = vi.hoisted(() => ({
  deleteCategoryAction: vi.fn(),
  removeCategoryFromBudgetAction: vi.fn(),
  markShortSeenAction: vi.fn(),
  undoRemoveCategoryFromBudgetAction: vi.fn(),
  saveCategoryAction: vi.fn(),
}));
vi.mock("@/app/(app)/budget/actions", () => actions);
const moves = vi.hoisted(() => ({ undoMoveMoneyAction: vi.fn(), moveMoneyAction: vi.fn(), coverOverspendAction: vi.fn() }));
vi.mock("@/app/(app)/budget/cover/actions", () => moves);
vi.mock("@/app/(app)/budget/fundActions", () => ({ confirmSavingsAction: vi.fn(), saveFundAction: vi.fn(), addToFundAction: vi.fn() }));
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { BudgetOverview } from "./BudgetOverview";
import { BUDGET_TOAST, keepBudgetToast } from "./budgetToast";
import { zhTW } from "@/i18n/messages/zh-TW";

const period: Period = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
const today = "2026-12-13";
const noSaving: SavingView = { funds: [], waiting: [] };
const cat = (id: string, name: string, kind: "need" | "want", icon: string): CategoryRow => ({ id, name, kind, icon, colour: null, removed_from: null, user_id: "u" });
const categories = [
  cat("housing", "Housing", "need", "home"),
  cat("grocery", "Grocery", "need", "cart"),
  cat("eating", "Eating out & Socialising", "want", "utensils"),
  cat("transport", "Transport", "need", "bus"),
  cat("shopping", "Shopping", "want", "bag"),
];
const fig = (categoryId: string, kind: "need" | "want", allocatedPence: number, spentPence: number): CategoryFigure => ({
  categoryId,
  kind,
  allocatedPence,
  spentPence,
  leftPence: allocatedPence - spentPence,
  overPence: Math.max(0, spentPence - allocatedPence),
  noBudget: false,
});
const d1: BudgetSummary = {
  poolPence: 388623,
  spentPence: 152925,
  leftToSpendPence: 235698,
  essentialsPence: 14557,
  essentials: [
    { categoryId: "grocery", pence: 8757 },
    { categoryId: "transport", pence: 5800 },
  ],
  billsDuePence: 12298,
  billsDueCount: 5,
  billsDueLastDate: "2026-12-23",
  freeToSpendPence: 208843,
  unallocatedPence: 0,
  overAllocatedPence: 0,
  daysLeft: 11,
  safeToSpendPerDayPence: 18986,
  categories: [
    fig("housing", "need", 95000, 95000),
    fig("grocery", "need", 40000, 31243),
    fig("eating", "want", 16000, 13850),
    fig("transport", "need", 12000, 6200),
    fig("shopping", "want", 12000, 5430),
  ],
  status: "on_track",
};
const due = [{ ruleId: "r1", name: "Spotify", categoryId: "other", frequency: "monthly" as const, date: "2026-12-15", pence: 12298 }];
const base = {
  period,
  summary: d1,
  categories,
  saving: noSaving,
  today,
  tab: "spending" as const,
  upcoming: { due, paid: [], hasRules: true },
  inUse: ["housing", "grocery", "eating", "transport"],
  coverablePence: 0,
};

beforeEach(() => {
  window.sessionStorage.clear();
  for (const f of [...Object.values(actions), ...Object.values(moves), ...Object.values(router)]) f.mockReset();
});

describe("row 1 · one ⓘ per Budget card (R10, R126)", () => {
  it("the 'a day' line ends in ⓘ, not ›, and opens D1i", () => {
    render(<BudgetOverview {...base} />);
    const line = screen.getByRole("button", { name: "How £189.86 a day is worked out" });
    expect(line.querySelector("svg.lucide-info")).not.toBeNull();
    expect(line.querySelector("svg.lucide-chevron-right")).toBeNull();
    fireEvent.click(line);
    expect(screen.getByRole("dialog", { name: "£189.86 a day" })).toBeInTheDocument();
  });
});

describe("row 2 · starts short opens one sheet (ST1c, ST1d, ST1e, R112)", () => {
  const start: Period = { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" };
  const fresh = { ...d1, spentPence: 0, categories: d1.categories.map((f) => ({ ...f, spentPence: 0, leftPence: f.allocatedPence, overPence: 0 })) };
  const short = { ...base, summary: fresh, period: start, today: "2026-12-24" };

  it("the pill, '−£84.20' and 'a day ⓘ' each open ST1e: your plan, then over last budget", () => {
    render(<BudgetOverview {...short} startsShort={{ pence: 8420, firstOpen: true }} />);
    const ways = [
      () => screen.getByRole("button", { name: /Starts £84.20 short/ }),
      () => screen.getByRole("button", { name: "£84.20 less, because the last budget went over" }),
      () => screen.getByRole("button", { name: /a day is worked out$/ }),
    ];
    for (const way of ways) {
      fireEvent.click(way());
      const sheet = screen.getByRole("dialog");
      expect(sheet).toHaveTextContent("Your plan");
      expect(sheet).toHaveTextContent("Over last budget");
      expect(sheet).toHaveTextContent("You chose to take it from this one");
      expect(sheet).toHaveTextContent("− £84.20");
      fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    }
  });

  it("with something spent, Your plan is still the plan, and what's spent comes off before Left to spend", () => {
    // Plan £3,886.23; £84.20 carried over; £150.00 spent: Left to spend £3,652.03.
    const spent = { ...fresh, spentPence: 15000, leftToSpendPence: 388623 - 8420 - 15000 };
    render(<BudgetOverview {...short} summary={spent} startsShort={{ pence: 8420, firstOpen: false }} />);
    fireEvent.click(screen.getByRole("button", { name: /Starts £84.20 short/ }));
    const rows = within(screen.getByRole("dialog")).getAllByRole("listitem").map((r) => r.textContent);
    expect(rows[0]).toBe("Your plan£3,886.23");
    expect(rows[1]).toContain("Over last budget");
    expect(rows[1]).toContain("− £84.20");
    expect(rows[2]).toBe("Spent− £150.00");
    expect(rows[3]).toBe("Left to spend£3,652.03");
  });

  it("'−£84.20' has no icon of its own", () => {
    render(<BudgetOverview {...short} startsShort={{ pence: 8420, firstOpen: true }} />);
    expect(screen.getByRole("button", { name: "£84.20 less, because the last budget went over" }).querySelector("svg")).toBeNull();
  });

  it("ST1d: the first open rolls Left to spend down and marks it seen, once; a later visit shows no roll and no '−£84.20'", () => {
    const { container, unmount } = render(<BudgetOverview {...short} startsShort={{ pence: 8420, firstOpen: true }} />);
    expect(container.querySelector("[data-roll]")).not.toBeNull();
    expect(actions.markShortSeenAction).toHaveBeenCalledTimes(1);
    unmount();
    window.sessionStorage.clear();
    const later = render(<BudgetOverview {...short} startsShort={{ pence: 8420, firstOpen: false }} />);
    expect(later.container.querySelector("[data-roll]")).toBeNull();
    expect(screen.queryByRole("button", { name: "£84.20 less, because the last budget went over" })).toBeNull();
    expect(screen.getByText("Starts £84.20 short")).toBeInTheDocument();
  });

  it("'−£84.20' stays for the rest of the visit once it has shown", () => {
    const { unmount } = render(<BudgetOverview {...short} startsShort={{ pence: 8420, firstOpen: true }} />);
    unmount();
    render(<BudgetOverview {...short} startsShort={{ pence: 8420, firstOpen: false }} />);
    expect(screen.getByRole("button", { name: "£84.20 less, because the last budget went over" })).toBeInTheDocument();
  });
});

describe("row 5 · the bar's tooltip (D1t)", () => {
  it("reads '£1,529.25 of £3,886.23 spent from your budget'", () => {
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "Show amount spent" }));
    expect(screen.getByText(/spent from your budget/)).toHaveTextContent("£1,529.25 of £3,886.23 spent from your budget");
  });
});

describe("row 4 · the status pill follows R129 (DP)", () => {
  const over: BudgetSummary = { ...d1, categories: [...d1.categories.slice(0, 2), fig("eating", "want", 16000, 17240), ...d1.categories.slice(3)], status: "spending_fast" };

  it("D1o: one category over, the budget not: an amber '1 category over' with the alert icon, no Move money box", () => {
    render(<BudgetOverview {...base} summary={over} />);
    const pill = screen.getByText("1 category over").closest(".bg-warning-tint")!;
    expect(pill.querySelector("svg.lucide-triangle-alert")).not.toBeNull();
    expect(screen.queryByText("Spending fast")).toBeNull();
    expect(screen.queryByRole("link", { name: "Move money" })).toBeNull();
  });

  it("D1o: the over row reads '⚠ £12.40 over' in red with '£172.40 of £160' under the bar", () => {
    render(<BudgetOverview {...base} summary={over} />);
    const row = screen.getByRole("link", { name: /^Eating out/ });
    expect(row).toHaveTextContent("£12.40 over");
    expect(row).toHaveTextContent("£172.40 of £160");
    expect(row.querySelector(".text-danger-fg svg.lucide-triangle-alert")).not.toBeNull();
  });

  it("'2 categories over' for two", () => {
    const two: BudgetSummary = { ...over, categories: [...over.categories.slice(0, 4), fig("shopping", "want", 12000, 12500)] };
    render(<BudgetOverview {...base} summary={two} />);
    expect(screen.getByText("2 categories over")).toBeInTheDocument();
  });

  it("Over budget beats a category over; a category over beats Tight", () => {
    const { unmount } = render(<BudgetOverview {...base} summary={{ ...over, leftToSpendPence: -100, status: "out_of_budget" }} />);
    expect(screen.getAllByText("Over budget").length).toBeGreaterThan(0);
    expect(screen.queryByText("1 category over")).toBeNull();
    unmount();
    render(<BudgetOverview {...base} summary={{ ...over, status: "tight" }} />);
    expect(screen.getByText("1 category over")).toBeInTheDocument();
    expect(screen.queryByText("Tight")).toBeNull();
  });

  it("Starts £84.20 short on the budget's days 1–2, then the normal status (R112)", () => {
    const start: Period = { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" };
    const fresh = { ...d1, spentPence: 0, categories: d1.categories.map((f) => ({ ...f, spentPence: 0, leftPence: f.allocatedPence, overPence: 0 })) };
    const { unmount } = render(<BudgetOverview {...base} summary={fresh} period={start} today="2026-12-25" startsShort={{ pence: 8420, firstOpen: false }} />);
    const pill = screen.getByText("Starts £84.20 short").closest(".bg-warning-tint")!;
    expect(pill.querySelector("svg.lucide-triangle-alert")).not.toBeNull();
    unmount();
    // Day 1: Starts short beats New budget.
    const { unmount: u2 } = render(<BudgetOverview {...base} summary={fresh} period={start} today="2026-12-24" startsShort={{ pence: 8420, firstOpen: false }} />);
    expect(screen.getByText("Starts £84.20 short")).toBeInTheDocument();
    expect(screen.queryByText("New budget")).toBeNull();
    u2();
    render(<BudgetOverview {...base} summary={fresh} period={start} today="2026-12-26" startsShort={{ pence: 8420, firstOpen: false }} />);
    expect(screen.queryByText("Starts £84.20 short")).toBeNull();
    expect(screen.getByText("On track")).toBeInTheDocument();
  });

  it("no '1 category low': a category with little left is not news", () => {
    render(<BudgetOverview {...base} summary={{ ...d1, categories: [fig("grocery", "need", 40000, 39900)] }} />);
    expect(screen.queryByText(/low/)).toBeNull();
    expect(screen.getByText("On track")).toBeInTheDocument();
  });
});

describe("row 3 · the category ⋯ menu (D2, D2o, R12, R138)", () => {
  it("a category with expenses: Edit · Move money · Remove from budget, never Delete", () => {
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Grocery" }));
    const menu = screen.getByRole("menu", { name: "More for Grocery" });
    const items = within(menu).getAllByRole("menuitem").map((i) => i.textContent);
    expect(items).toEqual(["Edit", "Move money", "Remove from budget"]);
    expect(within(menu).getByRole("menuitem", { name: "Move money" })).toHaveAttribute("href", "/budget/cover?category=grocery");
  });

  it("a category with nothing logged: Edit · Move money · Delete category", () => {
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Shopping" }));
    const items = within(screen.getByRole("menu", { name: "More for Shopping" }))
      .getAllByRole("menuitem")
      .map((i) => i.textContent);
    expect(items).toEqual(["Edit", "Move money", "Delete category"]);
  });

  it("D1r: Remove from budget shows the toast with Undo; Undo puts it back", async () => {
    actions.removeCategoryFromBudgetAction.mockResolvedValue({ removed: { categoryId: "grocery", allocations: [{ periodId: "p", amountPence: 40000 }] }, spentPence: 31243 });
    actions.undoRemoveCategoryFromBudgetAction.mockResolvedValue(undefined);
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Grocery" }));
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Remove from budget" })));
    expect(actions.removeCategoryFromBudgetAction).toHaveBeenCalledWith("grocery");
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("Grocery removed from budget");
    expect(toast).toHaveTextContent("Its £312.43 spent still counts");
    expect(router.refresh).toHaveBeenCalled();
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(actions.undoRemoveCategoryFromBudgetAction).toHaveBeenCalledWith({ categoryId: "grocery", allocations: [{ periodId: "p", amountPence: 40000 }] });
  });

  it("D1r from the category's own screen: the kept toast shows on the budget, with Undo", async () => {
    const removed = { categoryId: "grocery", allocations: [{ periodId: "p1", amountPence: 40000 }] };
    keepBudgetToast({ kind: "removed", name: "Grocery", spentPence: 31243, removed });
    actions.undoRemoveCategoryFromBudgetAction.mockResolvedValue(undefined);
    render(<BudgetOverview {...base} />);
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("Grocery removed from budget");
    expect(toast).toHaveTextContent("Its £312.43 spent still counts");
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(actions.undoRemoveCategoryFromBudgetAction).toHaveBeenCalledWith(removed);
  });

  it("D1r: a failed Undo is said on the screen, not in a toast (R131)", async () => {
    actions.removeCategoryFromBudgetAction.mockResolvedValue({ removed: { categoryId: "grocery", allocations: [] }, spentPence: 31243 });
    actions.undoRemoveCategoryFromBudgetAction.mockResolvedValue({ error: "This budget changed in another tab. Reload and try again." });
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Grocery" }));
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Remove from budget" })));
    const toast = await screen.findByRole("status");
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(await screen.findByRole("alert")).toHaveTextContent("This budget changed in another tab.");
  });

  it("D1m: after Move money the toast reads 'Moved £12.40 to Eating out & Socialising · From Shopping · both limits updated', with Undo", async () => {
    keepBudgetToast({ kind: "moved", moveId: "m1", categoryId: "eating", amountPence: 1240, to: "Eating out & Socialising", from: ["Shopping"], categorySources: 1 });
    moves.undoMoveMoneyAction.mockResolvedValue(undefined);
    render(<BudgetOverview {...base} />);
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("Moved £12.40 to Eating out & Socialising");
    expect(toast).toHaveTextContent("From Shopping · both limits updated");
    expect(window.sessionStorage.getItem(BUDGET_TOAST)).toBeNull();
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(moves.undoMoveMoneyAction).toHaveBeenCalledWith({ moveId: "m1", categoryId: "eating", amountPence: 1240 });
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
  });
});

describe("D1m's second line says only what changed (a fund has no limit)", () => {
  const line = async (from: string[], categorySources: number) => {
    keepBudgetToast({ kind: "moved", moveId: "m1", categoryId: "eating", amountPence: 1240, to: "Eating out & Socialising", from, categorySources });
    const { unmount } = render(<BudgetOverview {...base} />);
    const text = (await screen.findByRole("status")).textContent;
    unmount();
    return text;
  };

  it("from savings only: just the category's limit", async () => {
    expect(await line(["Emergency savings"], 0)).toContain("From Emergency savings · its limit updated");
  });

  it("from a category and savings: both limits; from two categories: every limit", async () => {
    expect(await line(["Shopping", "Emergency savings"], 1)).toContain("From Shopping, Emergency savings · both limits updated");
    expect(await line(["Shopping", "Grocery"], 2)).toContain("From Shopping, Grocery · all 3 limits updated");
  });

  it("zh-TW lists the sources with 、", () => {
    expect(zhTW.budget.movedToastLine(["購物", "緊急存款"], 1)).toBe("從「購物」、「緊急存款」轉出，兩邊的上限都已更新");
    expect(zhTW.budget.movedToastLine(["緊急存款"], 0)).toBe("從「緊急存款」轉出，上限已更新");
  });
});

describe("rows 8 and 9 · the whole budget over (D10, D10n, R137)", () => {
  const over: BudgetSummary = {
    ...d1,
    spentPence: 397043,
    leftToSpendPence: -8420,
    status: "out_of_budget",
    categories: [fig("eating", "want", 16000, 22000), fig("grocery", "need", 40000, 38840)],
  };

  it("D10 keeps the red box and Move money, and gains the bills row", () => {
    render(<BudgetOverview {...base} summary={over} coverablePence={1160} />);
    expect(screen.getByRole("link", { name: "Move money" })).toHaveAttribute("href", "/budget/cover");
    expect(screen.getByRole("link", { name: /in bills by/ })).toHaveTextContent("£122.98 in bills by 23 Dec");
  });

  it("D10n: with nothing to move, the box says it comes off the next budget and Move money goes", () => {
    render(<BudgetOverview {...base} summary={over} coverablePence={0} />);
    expect(screen.getByText("Nothing left to move. The £84.20 comes off your next budget.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Move money" })).toBeNull();
    expect(screen.queryByText("Move money from a category with some left, or take it from savings.")).toBeNull();
    expect(screen.getByRole("link", { name: /in bills by/ })).toBeInTheDocument();
  });
});

describe("D1w · a dot on the Saving tab while savings wait to be moved (R128)", () => {
  const waiting: SavingView = {
    funds: [],
    waiting: [{ periodId: "p1", start: "2026-11-24", end: "2026-12-23", savingsPence: 40000, prefill: [], prefillFrom: "none" }],
  };

  it("shows the dot, named for screen readers, and no banner or count", () => {
    render(<BudgetOverview {...base} saving={waiting} />);
    const tab = screen.getByRole("radio", { name: "Saving, £400.00 waiting to be moved" });
    expect(tab.querySelector("[data-dot]")).not.toBeNull();
    expect(tab).toHaveTextContent(/^Saving$/);
  });

  it("has no dot once they're moved", () => {
    render(<BudgetOverview {...base} />);
    expect(screen.getByRole("radio", { name: "Saving" }).querySelector("[data-dot]")).toBeNull();
  });
});
