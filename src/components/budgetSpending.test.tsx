import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { BudgetSummary, CategoryFigure, Period } from "@/lib/calc";
import type { SavingView } from "@/lib/data/funds";
import type { CategoryRow } from "@/lib/data/types";

vi.mock("@/app/(app)/budget/actions", () => ({ deleteCategoryAction: vi.fn(), removeFromBudgetAction: vi.fn() }));
vi.mock("@/app/(app)/budget/fundActions", () => ({ confirmSavingsAction: vi.fn(), saveFundAction: vi.fn(), addToFundAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), back: vi.fn() }) }));

import { BudgetOverview } from "./BudgetOverview";

// D1: 24 Nov – 23 Dec, today Sun 13 Dec, 11 days left.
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
  cat("health", "Health and fitness", "want", "dumbbell"),
  cat("subs", "Subscription", "want", "repeat"),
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
    { categoryId: "housing", pence: 0 },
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
    fig("health", "want", 4000, 0),
    fig("subs", "want", 6000, 1202),
  ],
  status: "on_track",
};

const due = [
  { ruleId: "r1", name: "Spotify", categoryId: "subs", frequency: "monthly" as const, date: "2026-12-15", pence: 1199 },
  { ruleId: "r2", name: "Netflix", categoryId: "subs", frequency: "monthly" as const, date: "2026-12-18", pence: 1099 },
  { ruleId: "r3", name: "Phone", categoryId: "other", frequency: "monthly" as const, date: "2026-12-20", pence: 5000 },
  { ruleId: "r4", name: "Gym", categoryId: "other", frequency: "monthly" as const, date: "2026-12-21", pence: 3000 },
  { ruleId: "r5", name: "Cloud", categoryId: "other", frequency: "monthly" as const, date: "2026-12-23", pence: 2000 },
];
const paid = [{ ruleId: "r0", name: "Rent", categoryId: "housing", date: "2026-12-01", pence: 95000 }];

const base = {
  period,
  summary: d1,
  categories,
  saving: noSaving,
  today,
  tab: "spending" as const,
  upcoming: { due, paid, hasRules: true },
};

describe("Budget: Spending (D1)", () => {
  it("has the page title, the status chip and the three tabs", () => {
    render(<BudgetOverview {...base} />);
    expect(screen.getByRole("heading", { level: 1, name: "Budget" })).toBeInTheDocument();
    expect(screen.getByText("On track")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Spending" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Saving" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Debts" })).toBeInTheDocument();
  });

  it("switches tabs and records the tab in the address", () => {
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("radio", { name: "Saving" }));
    expect(screen.getByRole("radio", { name: "Saving" })).toBeChecked();
    expect(window.location.search).toBe("?tab=saving");
    fireEvent.click(screen.getByRole("radio", { name: "Spending" }));
    expect(window.location.search).toBe("");
  });

  it("the card: Left to spend £2,356.98, '£189.86 a day · 11 days left' and the bills row (R11)", () => {
    render(<BudgetOverview {...base} />);
    expect(screen.getByText("Left to spend")).toBeInTheDocument();
    expect(screen.getByText("£2,356.98")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "How £189.86 a day is worked out" })).toHaveTextContent("£189.86 a day · 11 days left");
    const bills = screen.getByRole("link", { name: /in bills by/ });
    expect(bills).toHaveTextContent("£122.98 in bills by 23 Dec");
    expect(bills).toHaveTextContent("5 payments");
    expect(bills).toHaveAttribute("href", "/expenses/recurring");
  });

  it("tapping the line opens the D1i sheet with its five rows and Done", () => {
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "How £189.86 a day is worked out" }));
    const sheet = screen.getByRole("dialog", { name: "£189.86 a day" });
    const row = (label: string) => within(sheet).getByText(label).closest("li")!;
    expect(row("Left to spend")).toHaveTextContent("£2,356.98");
    expect(row("Essentials still to buy")).toHaveTextContent("− £145.57");
    expect(row("Essentials still to buy")).toHaveTextContent("Grocery £87.57 · Transport £58.00 · Housing £0.00");
    expect(row("Bills still due")).toHaveTextContent("− £122.98");
    expect(row("Bills still due")).toHaveTextContent("5 payments by 23 Dec");
    expect(row("Free to spend")).toHaveTextContent("£2,088.43");
    expect(row("Days left")).toHaveTextContent("÷ 11");
    expect(row("Days left")).toHaveTextContent("Today to 23 Dec");
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lists categories with what's left and a line under the bar", () => {
    render(<BudgetOverview {...base} />);
    const row = (name: string) => screen.getByRole("link", { name: new RegExp(`^${name.replace("&", "&")}`) });
    expect(row("Housing")).toHaveTextContent("£0.00 left");
    expect(row("Housing")).toHaveTextContent("£950 paid on 1 Dec");
    expect(row("Grocery")).toHaveTextContent("£87.57 left");
    expect(row("Grocery")).toHaveTextContent("of £400");
    expect(row("Health and fitness")).toHaveTextContent("of £40 · nothing spent yet");
    expect(row("Subscription")).toHaveTextContent("£22.98 left to pay · Spotify, Netflix");
    expect(row("Grocery")).toHaveAttribute("href", "/budget/grocery");
    expect(screen.getByRole("link", { name: "Add category" })).toHaveAttribute("href", "/budget/categories/new");
  });

  it("each category's ⋯ opens Edit and Delete category (D2)", () => {
    render(<BudgetOverview {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Grocery" }));
    const menu = screen.getByRole("menu", { name: "Grocery" });
    expect(within(menu).getByRole("menuitem", { name: "Edit" })).toHaveAttribute("href", "/budget/grocery/edit");
    expect(within(menu).getByRole("menuitem", { name: "Delete category" })).toBeInTheDocument();
  });
});

describe("Budget: Spending, other states", () => {
  const d1c: BudgetSummary = { ...d1, leftToSpendPence: 426006, daysLeft: 31, safeToSpendPerDayPence: 8603, spentPence: 0, poolPence: 426006 };
  const newPeriod: Period = { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" };

  it("D1b: the review banner with 'Action required', and Review (no icon) opening /review", () => {
    render(
      <BudgetOverview
        {...base}
        period={newPeriod}
        today="2026-12-24"
        summary={d1c}
        review={{ pending: { periodId: "p", monthLabel: "November", resultPence: 37383 }, carried: [], nudgePence: null, adjustments: [] }}
      />,
    );
    expect(screen.getByText("Action required")).toBeInTheDocument();
    expect(screen.getByText("Last budget ended")).toBeInTheDocument();
    expect(screen.getByText("£373.83 left over")).toBeInTheDocument();
    const review = screen.getByRole("link", { name: /Review/ });
    expect(review).toHaveAttribute("href", "/review");
    expect(review.querySelectorAll("svg").length).toBeLessThanOrEqual(1);
    expect(screen.getByText("New budget")).toBeInTheDocument();
  });

  it("D1c: '£86.03 a day · 31 days left' and no 'left over' anywhere", () => {
    const { container } = render(<BudgetOverview {...base} period={newPeriod} today="2026-12-24" summary={d1c} />);
    expect(screen.getByRole("button", { name: "How £86.03 a day is worked out" })).toHaveTextContent("£86.03 a day · 31 days left");
    expect(container.textContent).not.toMatch(/left over/i);
  });

  it("E4: with no recurring payments, '£201.04 a day' and the row inviting you to add them", () => {
    render(<BudgetOverview {...base} summary={{ ...d1, safeToSpendPerDayPence: 20104 }} upcoming={{ due: [], paid: [], hasRules: false }} />);
    expect(screen.getByRole("button", { name: /£201.04 a day/ })).toHaveTextContent("£201.04 a day · 11 days left");
    expect(screen.getByRole("link", { name: "Add your bills and subscriptions" })).toHaveAttribute("href", "/expenses/recurring");
    expect(screen.queryByRole("link", { name: /in bills by/ })).toBeNull();
  });

  it("D10: over budget by £84.20, a danger tip with no icon and Move money", () => {
    const over: BudgetSummary = {
      ...d1,
      spentPence: 397043,
      leftToSpendPence: -8420,
      status: "out_of_budget",
      categories: [fig("eating", "want", 16000, 22000), fig("grocery", "need", 40000, 38840)],
    };
    render(<BudgetOverview {...base} summary={over} />);
    expect(screen.getByText("Over budget by")).toBeInTheDocument();
    expect(screen.getByText("£84.20")).toBeInTheDocument();
    expect(screen.getByText("£3,970.43 spent of £3,886.23 · 11 days left")).toBeInTheDocument();
    const tip = screen.getByText("Move money from a category with some left, or take it from savings.").closest(".bg-danger-tint")!;
    expect(tip).not.toBeNull();
    expect(tip.querySelector("svg")).toBeNull();
    expect(screen.getByRole("link", { name: "Move money" })).toHaveAttribute("href", "/budget/cover");
    expect(screen.getAllByText("Over budget").length).toBeGreaterThan(0);
    const eating = screen.getByRole("link", { name: /^Eating out/ });
    expect(eating).toHaveTextContent("£220.00 of £160.00");
    expect(eating).toHaveTextContent("£60.00 over");
  });

  it("R12: when essentials and bills don't fit in what's left, the chip is an amber Tight, not red", () => {
    const tight: BudgetSummary = { ...d1, freeToSpendPence: -3000, safeToSpendPerDayPence: 0, status: "tight" };
    render(<BudgetOverview {...base} summary={tight} />);
    const chip = screen.getByText("Tight");
    expect(chip.closest(".bg-warning-tint")).not.toBeNull();
    expect(screen.queryByText("Over budget")).toBeNull();
    expect(screen.queryByText("Over budget by")).toBeNull();
  });

  it("R12: the Tight chip carries an icon as well as the word, never colour alone", () => {
    const tight: BudgetSummary = { ...d1, freeToSpendPence: -3000, safeToSpendPerDayPence: 0, status: "tight" };
    render(<BudgetOverview {...base} summary={tight} />);
    const chip = screen.getByText("Tight").closest(".bg-warning-tint")!;
    expect(chip.querySelector("svg.lucide-triangle-alert")).not.toBeNull();
  });

  it("D10: over only through spending with no budget, there's nothing Move money could cover, so no button", () => {
    const gifts: CategoryFigure = { categoryId: "gifts", kind: null, allocatedPence: 0, spentPence: 9000, leftPence: 0, overPence: 9000, noBudget: true };
    const over: BudgetSummary = {
      ...d1,
      spentPence: 397043,
      leftToSpendPence: -8420,
      status: "out_of_budget",
      categories: [fig("grocery", "need", 40000, 38840), gifts],
    };
    render(<BudgetOverview {...base} summary={over} />);
    expect(screen.getByText("Over budget by")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Move money" })).toBeNull();
  });

  it("D11: no categories yet, with Add category", () => {
    render(<BudgetOverview {...base} categories={[]} summary={{ ...d1c, categories: [], essentials: [] }} period={newPeriod} today="2026-12-24" />);
    expect(screen.getByText("Nothing spent yet · 31 days left")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No categories yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add category" })).toHaveAttribute("href", "/budget/categories/new");
    expect(screen.queryByText("New budget")).toBeNull();
  });

  it("D11: with no categories there is nothing to be on track with, so no status chip", () => {
    render(<BudgetOverview {...base} categories={[]} summary={{ ...d1c, categories: [], essentials: [] }} period={newPeriod} today="2027-01-02" />);
    expect(screen.queryByText("On track")).toBeNull();
    expect(screen.queryByText("New budget")).toBeNull();
  });
});

describe("Budget: the saved notice (the one toast)", () => {
  it("says Budget saved above the nav, with no Undo, and goes after 4 s", () => {
    vi.useFakeTimers();
    try {
      render(<BudgetOverview {...base} notice="saved" />);
      const toast = screen.getByRole("status");
      expect(toast).toHaveTextContent("Budget saved.");
      expect(toast).toHaveClass("fixed", "bottom-toast-nav");
      expect(within(toast).queryByRole("button")).toBeNull();
      act(() => vi.advanceTimersByTime(4_000));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
