import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BudgetSummary, CategoryFigure, Period } from "@/lib/calc";
import type { SavingView } from "@/lib/data/funds";
import type { CategoryRow } from "@/lib/data/types";
const actions = vi.hoisted(() => ({
  saveCategoryAction: vi.fn(),
  deleteCategoryAction: vi.fn(),
  removeFromBudgetAction: vi.fn(),
}));
vi.mock("@/app/(app)/budget/actions", () => actions);
vi.mock("@/app/(app)/budget/fundActions", () => ({ confirmSavingsAction: vi.fn(), saveFundAction: vi.fn(), addFundMovementAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { BudgetOverview } from "./BudgetOverview";
import { BudgetSummaryCard } from "./BudgetSummaryCard";
import { CategoryDetail } from "./CategoryDetail";

const period: Period = { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" };
const noSaving: SavingView = { funds: [], waiting: [] };

function category(id: string, name: string, kind: "need" | "want"): CategoryRow {
  return { id, name, kind, icon: null, colour: null, user_id: "u1" };
}
const categories = [
  category("rent", "Rent", "need"),
  category("food", "Groceries", "need"),
  category("fun", "Going out", "want"),
  category("gifts", "Gifts", "want"),
];

function fig(over: Partial<CategoryFigure> & Pick<CategoryFigure, "categoryId">): CategoryFigure {
  return { kind: "want", allocatedPence: 0, spentPence: 0, leftPence: 0, overPence: 0, noBudget: false, ...over };
}

function summary(over: Partial<BudgetSummary> = {}): BudgetSummary {
  return {
    poolPence: 250000,
    spentPence: 0,
    leftToSpendPence: 250000,
    essentialsPence: 150000,
    essentials: [{ categoryId: "rent", pence: 150000 }],
    billsDuePence: 0,
    billsDueCount: 0,
    billsDueLastDate: null,
    freeToSpendPence: 100000,
    unallocatedPence: 0,
    overAllocatedPence: 0,
    daysLeft: 10,
    safeToSpendPerDayPence: 10000,
    categories: [
      fig({ categoryId: "rent", kind: "need", allocatedPence: 150000, leftPence: 150000 }),
      fig({ categoryId: "fun", kind: "want", allocatedPence: 100000, leftPence: 100000 }),
    ],
    status: "on_track",
    ...over,
  };
}

/** The element whose own text (across child elements) is exactly `text`. */
function byText(text: string): HTMLElement {
  return screen.getByText((_, el) => {
    if (!el || el.textContent !== text) return false;
    return ![...el.children].some((child) => child.textContent === text);
  });
}

function cardFor(name: string): HTMLElement {
  return screen.getByRole("link", { name: new RegExp(`^${name}`) });
}

describe("BudgetOverview", () => {
  it("without a budget shows only the set-up empty state: no £0 and no On Track", () => {
    const { container } = render(<BudgetOverview period={period} summary={null} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(screen.getByRole("heading", { name: "Set up your budget" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /set up your budget/i })).toHaveAttribute("href", "/onboarding");
    expect(container.textContent).not.toMatch(/£0/);
    expect(container.textContent).not.toMatch(/On Track/i);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("with no expenses shows the full pool as Left to spend and On Track", () => {
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    const card = screen.getByRole("region", { name: "This budget" });
    expect(within(card).getByText((_, el) => el?.textContent === "£2,500.00" && el.classList.contains("text-hero"))).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Spent so far" })).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByText("On track")).toBeInTheDocument();
    expect(byText("£1,500 left of £1,500")).toBeInTheDocument();
  });

  it("each category row has its own ⋯ with Edit and Delete, and an Add category button", () => {
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(screen.getByRole("link", { name: "Add category" })).toHaveAttribute("href", "/budget/categories/new");
    const name = categories[0].name;
    fireEvent.click(screen.getByRole("button", { name: `More actions for ${name}` }));
    const menu = screen.getByRole("menu", { name });
    expect(within(menu).getByRole("menuitem", { name: "Edit" })).toHaveAttribute("href", `/budget/${categories[0].id}/edit`);
    expect(within(menu).getByRole("menuitem", { name: "Delete category" })).toHaveAttribute("href", `/budget/${categories[0].id}?delete=1`);
  });

  it("shows the period dates, the next budget date and a Set new budget link", () => {
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(screen.getByText("1 Nov")).toBeInTheDocument();
    expect(screen.getByText("30 Nov")).toBeInTheDocument();
    expect(byText("Next budget1 Dec")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set new budget" })).toHaveAttribute("href", "/budget/edit");
  });

  it("confirms a saved budget or a deleted category after returning from the editor", () => {
    const { rerender } = render(
      <BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" notice="saved" />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Budget saved.");
    rerender(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" notice="deleted" />);
    expect(screen.getByRole("status")).toHaveTextContent("Category deleted.");
    rerender(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(screen.queryByText(/saved|deleted/)).not.toBeInTheDocument();
  });

  it("clears ?saved from the address once shown, keeping other parameters", () => {
    window.history.replaceState(null, "", "/budget?saved=1&tab=saving");
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="saving" notice="saved" />);
    expect(window.location.search).toBe("?tab=saving");
    // The Saving tab has its own (empty) status line too.
    expect(screen.getByText("Budget saved.").closest('[role="status"]')).not.toBeNull();
    window.history.replaceState(null, "", "/");
  });

  it("shows the reference safe to spend per day in the gauge", () => {
    const ref = summary({
      poolPence: 600000,
      spentPence: 169822,
      leftToSpendPence: 430178,
      essentialsPence: 0,
      essentials: [],
      freeToSpendPence: 430178,
      daysLeft: 5,
      safeToSpendPerDayPence: 86036,
      categories: [],
    });
    render(<BudgetOverview period={period} summary={ref} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    const card = screen.getByRole("region", { name: "This budget" });
    expect(within(card).getByText((_, el) => el?.textContent === "£4,301.78" && el.classList.contains("text-hero"))).toBeInTheDocument();
    expect(within(card).getByText(/5 days left$/)).toBeInTheDocument();
    // The summary card: safe to spend per day sits under the pace bar.
    expect(byText("Safe to spend per day£860.36")).toBeInTheDocument();
    expect(within(card).getByText("£860.36")).toBeInTheDocument();
  });

  it("explains the daily figure in a sheet: left to spend less essentials and bills, over the days left (D1i)", () => {
    const d1 = summary({
      leftToSpendPence: 235698,
      essentialsPence: 14557,
      essentials: [
        { categoryId: "food", pence: 8757 },
        { categoryId: "rent", pence: 5800 },
      ],
      billsDuePence: 12298,
      billsDueCount: 5,
      billsDueLastDate: "2026-11-30",
      freeToSpendPence: 208843,
      daysLeft: 11,
      safeToSpendPerDayPence: 18986,
    });
    render(<BudgetOverview period={period} summary={d1} categories={categories} saving={noSaving} today="2026-11-20" tab="spending" />);
    const info = screen.getByRole("button", { name: "What safe to spend means" });
    fireEvent.click(info);
    const sheet = screen.getByRole("dialog", { name: "£189.86 a day" });
    expect(sheet).toHaveTextContent("What you can spend each day and still have your essentials and bills covered.");
    const rows = within(sheet).getByRole("list", { name: "How it's worked out" });
    const items = within(rows).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual([
      "Left to spend£2,356.98",
      "Essentials still to buyGroceries £87.57 · Rent £58.00− £145.57",
      "Bills still due5 payments by 30 Nov− £122.98",
      "Free to spend£2,088.43",
      "Days leftToday to 30 Nov÷ 11",
    ]);
    expect(sheet).toHaveTextContent("Spend less today and tomorrow’s amount goes up.");
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(info).toHaveFocus();
  });

  it("shows no bills as £0.00 with no payments line (E4)", () => {
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    fireEvent.click(screen.getByRole("button", { name: "What safe to spend means" }));
    const rows = within(screen.getByRole("dialog")).getByRole("list", { name: "How it's worked out" });
    expect(within(rows).getAllByRole("listitem")[2]).toHaveTextContent(/^Bills still due− £0\.00$/);
  });

  it("shows an overspent need as £X over in red with a red, full bar", () => {
    const s = summary({
      spentPence: 170000,
      leftToSpendPence: 80000,
      essentialsPence: 0,
      essentials: [{ categoryId: "rent", pence: 0 }],
      freeToSpendPence: 80000,
      categories: [
        fig({ categoryId: "rent", kind: "need", allocatedPence: 150000, spentPence: 170000, leftPence: -20000, overPence: 20000 }),
        fig({ categoryId: "fun", kind: "want", allocatedPence: 100000, leftPence: 100000 }),
      ],
    });
    render(<BudgetOverview period={period} summary={s} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    const card = cardFor("Rent");
    const over = within(card).getByText("£200 over");
    expect(over.closest(".text-danger-fg")).not.toBeNull();
    const bar = within(card).getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(bar).toHaveAttribute("aria-valuetext", "Over budget");
  });

  it("shows spending with no allocation as no budget yet", () => {
    const s = summary({
      categories: [
        ...summary().categories,
        fig({ categoryId: "gifts", kind: null, noBudget: true, spentPence: 2500, leftPence: -2500, overPence: 2500 }),
      ],
    });
    render(<BudgetOverview period={period} summary={s} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    const card = cardFor("Gifts");
    expect(within(card).getByText(/no budget yet/i)).toBeInTheDocument();
    expect(within(card).queryByText(/over/)).not.toBeInTheDocument();
    expect(card.textContent).toContain("£25 spent");
  });

  it("over-allocated: red state, Over budget by £X, and every card keeps its true figure", () => {
    const s = summary({
      poolPence: 250000,
      spentPence: 255000,
      leftToSpendPence: -5000,
      essentialsPence: 499500,
      freeToSpendPence: -504500,
      overAllocatedPence: 400000,
      safeToSpendPerDayPence: 0,
      status: "out_of_budget",
      categories: [
        fig({ categoryId: "rent", kind: "need", allocatedPence: 500000, spentPence: 500, leftPence: 499500 }),
        fig({ categoryId: "fun", kind: "want", allocatedPence: 150000, spentPence: 254500, leftPence: -104500, overPence: 104500 }),
      ],
    });
    const { container } = render(<BudgetOverview period={period} summary={s} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(screen.getByText(/^Over budget by/)).toBeInTheDocument();
    expect(byText("£50.00")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Spent so far" }).querySelector("[data-fill]")).toHaveClass(
      "bg-danger-fg",
    );
    const notice = byText("Your allocations are £4,000.00 more than your spending money.");
    expect(notice.closest("[data-tone='danger']")).not.toBeNull();
    expect(byText("£4,995 left of £5,000")).toBeInTheDocument();
    expect(container.textContent).not.toContain("£0.00 left");
    expect(screen.getByText("Out of budget")).toBeInTheDocument();
  });

  it("shows £0.00 a day when free to spend is below zero, with the gauge over budget and Out of Budget", () => {
    const s = summary({
      spentPence: 255000,
      leftToSpendPence: -5000,
      essentialsPence: 150000,
      freeToSpendPence: -155000,
      safeToSpendPerDayPence: 0,
      status: "out_of_budget",
    });
    render(<BudgetOverview period={period} summary={s} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(byText("Safe to spend per day£0.00")).toBeInTheDocument();
    expect(screen.queryByText("-£155.00")).not.toBeInTheDocument();
    expect(byText("£50.00")).toBeInTheDocument();
    expect(screen.getByText("Out of budget")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "What safe to spend means" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Your essentials and bills come to more than you have left to spend");
  });

  it("shows £0.00 a day even while money is left, when essentials and bills are more than it", () => {
    const s = summary({ leftToSpendPence: 100000, essentialsPence: 80000, billsDuePence: 50000, billsDueCount: 2, billsDueLastDate: "2026-11-28", freeToSpendPence: -30000, safeToSpendPerDayPence: 0, status: "out_of_budget" });
    render(<BudgetOverview period={period} summary={s} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(byText("Safe to spend per day£0.00")).toBeInTheDocument();
    expect(screen.getByText("Out of budget")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "What safe to spend means" }));
    const sheet = screen.getByRole("dialog", { name: "£0.00 a day" });
    expect(within(sheet).getByRole("list", { name: "How it's worked out" })).toHaveTextContent("Free to spend£0.00");
    expect(sheet).toHaveTextContent("Your essentials and bills come to more than you have left to spend");
    expect(sheet).not.toHaveTextContent("Spend less today");
  });

  it("doesn't explain £0.00 a day while free to spend is positive", () => {
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    fireEvent.click(screen.getByRole("button", { name: "What safe to spend means" }));
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/Your essentials and bills come to more/);
  });

  it("lists later changes to this period's money under the gauge", () => {
    render(
      <BudgetOverview
        period={period}
        summary={summary()}
        categories={categories}
        saving={noSaving}
        today="2026-11-21"
        tab="spending"
        review={{
          pending: null,
          carried: [],
          nudgePence: null,
          adjustments: [
            { kind: "overspend", label: "October overspend", amountPence: -3000 },
            { kind: "late_change", label: "Adjustment for October", amountPence: -4000 },
            { kind: "from_fund", label: "from Emergency fund", amountPence: 10000 },
          ],
        }}
      />,
    );
    const card = screen.getByRole("region", { name: "This period" });
    expect(within(card).getByText("October overspend −£30.00")).toBeInTheDocument();
    expect(within(card).getByText("Adjustment for October: −£40.00")).toBeInTheDocument();
    expect(within(card).getByText("+£100.00 from Emergency fund")).toBeInTheDocument();
  });

  it("links each allocation card to its category detail", () => {
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    expect(cardFor("Rent")).toHaveAttribute("href", "/budget/rent");
    expect(cardFor("Going out")).toHaveAttribute("href", "/budget/fun");
  });

  it("opens the Saving tab with the funds and the savings waiting to be moved", () => {
    const saving: SavingView = {
      funds: [],
      waiting: [{ periodId: "nov", start: "2026-11-01", end: "2026-11-30", savingsPence: 30000, prefill: [], prefillFrom: "none" }],
    };
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={saving} today="2026-11-21" tab="saving" />);
    expect(screen.getByRole("tab", { name: "Saving" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("waiting to be moved", { exact: false }).textContent).toBe("£300.00 waiting to be moved");
    expect(screen.getByRole("heading", { name: "No funds yet" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Rent/ })).not.toBeInTheDocument();
  });

  it("switches tabs and records the tab in the URL", () => {
    render(<BudgetOverview period={period} summary={summary()} categories={categories} saving={noSaving} today="2026-11-21" tab="spending" />);
    fireEvent.click(screen.getByRole("tab", { name: "Saving" }));
    expect(screen.getByRole("heading", { name: "No funds yet" })).toBeInTheDocument();
    expect(window.location.search).toBe("?tab=saving");
    fireEvent.click(screen.getByRole("tab", { name: "Spending" }));
    expect(window.location.search).toBe("");
  });
});

const travel = category("travel", "Travel", "want");
const travelFigure = fig({ categoryId: "travel", kind: "want", allocatedPence: 500000, spentPence: 10000, leftPence: 490000 });
const txns = [
  { id: "t3", name: "Train", amountPence: 4000, date: "2026-11-20", fundName: null },
  { id: "t2", name: "Flights", amountPence: 30000, date: "2026-11-12", fundName: "Holiday" },
  { id: "t1", name: "Taxi", amountPence: 6000, date: "2026-11-03", fundName: null },
];

describe("CategoryDetail", () => {
  beforeEach(() => Object.values(actions).forEach((a) => a.mockReset()));

  it("shows Budget, Spent, Next budget, percent left, £X left and days left", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={txns} />);
    expect(screen.getByRole("heading", { name: "Travel" })).toBeInTheDocument();
    expect(screen.getByText("1 Nov – 30 Nov")).toBeInTheDocument();
    expect(byText("Budget£5,000.00")).toBeInTheDocument();
    expect(byText("Spent£100.00")).toBeInTheDocument();
    expect(byText("Next budgetTue 1 Dec")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: /travel/i });
    expect(bar).toHaveAttribute("aria-valuenow", "98");
    expect(screen.getByText("98% left")).toBeInTheDocument();
    expect(byText("£4,900.00 left")).toBeInTheDocument();
    expect(screen.getByText("4 days left")).toBeInTheDocument();
  });

  it("lists the expenses in the given order, tagging fund-paid ones", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={txns} />);
    const list = screen.getByRole("list", { name: /expenses/i });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining("Train"),
      expect.stringContaining("Flights"),
      expect.stringContaining("Taxi"),
    ]);
    expect(items[1]).toHaveTextContent("from Holiday");
    expect(items[1]).toHaveTextContent("Thu 12 Nov");
    expect(items[0]).not.toHaveTextContent("from");
  });

  it("opens each expense's edit form (to change its category) and comes back to the category", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={txns} />);
    const list = screen.getByRole("list", { name: /expenses/i });
    expect(within(list).getByRole("link", { name: /train/i })).toHaveAttribute(
      "href",
      `/expenses/t3?returnTo=${encodeURIComponent("/budget/travel")}`,
    );
    expect(within(list).getAllByRole("link")).toHaveLength(3);
  });

  it("logs an expense with the category chosen", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={txns} />);
    expect(screen.getByRole("link", { name: /log expense/i })).toHaveAttribute("href", "/expenses/new?category=travel&returnTo=/budget/travel");
  });

  it("the ⋯ menu offers Edit and Delete category", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={txns} />);
    fireEvent.click(screen.getByRole("button", { name: /more actions/i }));
    const menu = screen.getByRole("menu", { name: "Travel" });
    expect(within(menu).getByRole("menuitem", { name: "Edit" })).toHaveAttribute("href", "/budget/travel/edit");
    expect(within(menu).getByRole("menuitem", { name: "Delete category" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Rename" })).toBeNull();
  });

  it("opened from the list's Delete, it starts on the delete question", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={[]} startDelete />);
    expect(screen.getByRole("alertdialog", { name: "Delete Travel?" })).toBeInTheDocument();
  });

  it("Delete asks first, then deletes a category that was never used", async () => {
    actions.deleteCategoryAction.mockResolvedValue(undefined);
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete category" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Travel?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(actions.deleteCategoryAction).toHaveBeenCalledWith("travel"));
  });

  it("Delete on a category with expenses explains why and offers Remove from budget instead", async () => {
    actions.removeFromBudgetAction.mockResolvedValue(undefined);
    render(<CategoryDetail inUse="expenses" period={period} category={travel} figure={travelFigure} daysLeft={4} transactions={txns} />);
    fireEvent.click(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete category" }));
    const dialog = screen.getByRole("alertdialog", { name: "Travel is in use" });
    expect(dialog).toHaveTextContent(/it has expenses/i);
    expect(dialog).toHaveTextContent(/past spending keeps its category/i);
    expect(within(dialog).queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove from budget" }));
    await waitFor(() => expect(actions.removeFromBudgetAction).toHaveBeenCalledWith("travel"));
    expect(actions.deleteCategoryAction).not.toHaveBeenCalled();
  });

  it.each([
    ["recurring", /a recurring payment/i],
    ["history", /past budgets/i],
  ] as const)("names the reason (%s) and, with no budget now, offers no Remove from budget", (inUse, reason) => {
    render(<CategoryDetail inUse={inUse} period={period} category={travel} figure={null} daysLeft={4} transactions={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete category" }));
    const dialog = screen.getByRole("alertdialog", { name: "Travel is in use" });
    expect(dialog).toHaveTextContent(reason);
    expect(within(dialog).queryByRole("button", { name: "Remove from budget" })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows an overspent category as £X over in red with a red, full bar", () => {
    const over = fig({ categoryId: "travel", allocatedPence: 10000, spentPence: 20000, leftPence: -10000, overPence: 10000 });
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={over} daysLeft={4} transactions={txns} />);
    expect(byText("£100.00 over")).toHaveClass("text-danger-fg");
    const bar = screen.getByRole("progressbar", { name: /travel/i });
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(bar).toHaveAttribute("aria-valuetext", "Over budget");
    expect(screen.queryByText(/% left/)).not.toBeInTheDocument();
  });

  it("shows no budget yet for a category without an allocation", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={null} daysLeft={4} transactions={[]} />);
    expect(screen.getByText(/no budget yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.getByText(/expenses in this category this period will show here/i)).toBeInTheDocument();
  });

  it("shows one day left in the singular", () => {
    render(<CategoryDetail inUse={null} period={period} category={travel} figure={travelFigure} daysLeft={1} transactions={[]} />);
    expect(screen.getByText("1 day left")).toBeInTheDocument();
  });
});

describe("BudgetSummaryCard", () => {
  it("ends with what is left to pay, linking to recurring payments", () => {
    render(
      <BudgetSummaryCard summary={summary()} period={period} upcoming={{ totalPence: 12298, count: 5, lastDate: "2026-12-23", hasRules: true }} />,
    );
    const row = screen.getByRole("link", { name: /£122.98 left to pay by 23 Dec/ });
    expect(row).toHaveAttribute("href", "/expenses/recurring");
    expect(row).toHaveTextContent("5 payments");
    expect(row.className).toMatch(/min-h-11/);
  });

  it("invites bills and subscriptions when there are no recurring payments", () => {
    render(<BudgetSummaryCard summary={summary()} period={period} upcoming={{ totalPence: 0, count: 0, lastDate: null, hasRules: false }} />);
    expect(screen.getByRole("link", { name: /Add your bills and subscriptions/ })).toHaveAttribute("href", "/expenses/recurring");
  });

  it("shows no row when nothing is left to pay", () => {
    render(<BudgetSummaryCard summary={summary()} period={period} upcoming={{ totalPence: 0, count: 0, lastDate: null, hasRules: true }} />);
    expect(screen.queryByRole("link", { name: /left to pay|bills and subscriptions/ })).toBeNull();
  });

  it("holds the badge, Set new budget, left to spend, the pace bar and line, safe per day and next budget", () => {
    render(<BudgetSummaryCard summary={summary({ spentPence: 50000, leftToSpendPence: 200000 })} period={period} />);
    expect(screen.getByText("On track")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set new budget" })).toHaveAttribute("href", "/budget/edit");
    expect(screen.getByText("Left to spend")).toBeInTheDocument();
    expect(byText("£2,000.00")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Spent so far" });
    expect(bar).toHaveAttribute("aria-valuenow", "20");
    // 21 of 30 days passed: even spending would have used £1,750.00 of £2,500.00.
    expect(screen.getByText("20% spent with 70% of the time gone · £1,250.00 under pace")).toBeInTheDocument();
    expect(screen.getByText("of £2,500.00 · 10 days left")).toBeInTheDocument();
    expect(byText("Safe to spend per day£100.00")).toBeInTheDocument();
    expect(byText("Next budget1 Dec")).toBeInTheDocument();
  });

  it("says ahead of pace when spending runs faster than the days", () => {
    render(<BudgetSummaryCard summary={summary({ spentPence: 200000, leftToSpendPence: 50000, status: "spending_fast" })} period={period} />);
    expect(screen.getByText(/· £250.00 ahead of pace$/)).toBeInTheDocument();
  });

  it("over budget shows the overspend, fills the bar in danger and drops the pace line", () => {
    render(<BudgetSummaryCard summary={summary({ spentPence: 270000, leftToSpendPence: -20000, status: "out_of_budget" })} period={period} />);
    expect(screen.getByText(/Over budget by/)).toBeInTheDocument();
    expect(byText("£200.00")).toBeInTheDocument();
    expect(screen.queryByText(/pace/)).not.toBeInTheDocument();
    expect(screen.getByText("You've spent £200.00 more than this budget")).toBeInTheDocument();
    expect(screen.getByText("of £2,500.00 · 10 days left")).toBeInTheDocument();
    const fill = screen.getByRole("progressbar").querySelector("[data-fill]") as HTMLElement;
    expect(fill).toHaveClass("bg-danger-fg");
  });
});
