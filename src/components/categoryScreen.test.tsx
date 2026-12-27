import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CategoryFigure, Period } from "@/lib/calc";
import type { CategoryTxn } from "@/lib/data/category";
import type { CategoryRow } from "@/lib/data/types";

const actions = vi.hoisted(() => ({ deleteCategoryAction: vi.fn(), removeCategoryFromBudgetAction: vi.fn() }));
vi.mock("@/app/(app)/budget/actions", () => actions);
vi.mock("@/app/(app)/expenses/actions", () => ({ undoDeleteExpenseAction: vi.fn() }));
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { CategoryScreen } from "./CategoryScreen";
import { BUDGET_TOAST } from "./budgetToast";
import { keepExpenseToast } from "./expenseToast";

const period: Period = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
const eating: CategoryRow = { id: "eating", name: "Eating out & Socialising", kind: "want", icon: "utensils", colour: null, removed_from: null, user_id: "u" };
const figure: CategoryFigure = { categoryId: "eating", kind: "want", allocatedPence: 16000, spentPence: 13850, leftPence: 2150, overPence: 0, noBudget: false };

const txn = (name: string, pence: number, date: string): CategoryTxn => ({ id: `${name}-${date}`, name, amountPence: pence, date, fundName: null, paidWith: "card", cash: null, automatic: false, debtId: null });
const nine = [
  txn("Pret A Manger", 640, "2026-12-13"),
  txn("Costa Coffee", 960, "2026-12-08"),
  txn("Dishoom", 6420, "2026-12-06"),
  txn("The Harp", 2160, "2026-12-06"),
  txn("Nando's", 1450, "2026-12-03"),
  txn("Pizza Express", 995, "2026-12-02"),
  txn("Costa Coffee", 480, "2026-12-01"),
  txn("Greggs", 385, "2026-11-30"),
  txn("Pret A Manger", 360, "2026-11-28"),
];

const base = { period, category: eating, categories: [eating], figure, daysLeft: 11, transactions: nine, inUse: "expenses" as const, today: "2026-12-13" };

describe("Category screen (D3)", () => {
  it("shows the Deleted toast with Undo for an expense deleted from it (B1d)", () => {
    window.history.replaceState(null, "", "/budget/eating");
    keepExpenseToast({ kind: "deleted", name: "Dishoom", amountPence: 6420, date: "2026-12-06", categoryName: "Eating out & Socialising", deleted: { transaction: { id: "t" } } }, "/budget/eating");
    render(<CategoryScreen {...base} />);
    expect(screen.getByRole("status")).toHaveTextContent("Deleted · Dishoom £64.20");
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });

  it("has Back to Budget, the name, a ⋯, and Left to spend £21.50", () => {
    render(<CategoryScreen {...base} />);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/budget");
    expect(screen.getByRole("heading", { level: 1, name: "Eating out & Socialising" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More actions" })).toBeInTheDocument();
    expect(screen.getByText("Left to spend")).toBeInTheDocument();
    expect(screen.getByText("£21.50")).toBeInTheDocument();
  });

  it("the summary line has no expense count", () => {
    render(<CategoryScreen {...base} />);
    expect(screen.getByText("£138.50 spent of £160.00 · 11 days left")).toBeInTheDocument();
    expect(screen.queryByText(/9 expenses ·|· 9 expenses/)).toBeNull();
  });

  it("shows 5 expenses (name over Card, amount over date) and 'See all 9 expenses', which expands in place (D3e)", () => {
    const { container } = render(<CategoryScreen {...base} />);
    const rows = () => container.querySelectorAll("[data-expense-row]");
    expect(rows()).toHaveLength(5);
    const first = rows()[0] as HTMLElement;
    expect(first).toHaveTextContent("Pret A Manger");
    expect(first).toHaveTextContent("Card");
    expect(first).toHaveTextContent("£6.40");
    expect(first).toHaveTextContent("Today");
    expect(rows()[1]).toHaveTextContent("Tue 8 Dec");
    fireEvent.click(screen.getByRole("button", { name: "See all 9 expenses" }));
    expect(rows()).toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: "Show less" }));
    expect(rows()).toHaveLength(5);
  });

  it("divides the rows, with no line under the last one when nothing follows it", () => {
    const { container } = render(<CategoryScreen {...base} transactions={base.transactions.slice(0, 3)} />);
    const rows = [...container.querySelectorAll("section li")];
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.classList.contains("border-b"))).toEqual([true, true, false]);
  });

  it("Add expense opens the form with this category", () => {
    render(<CategoryScreen {...base} />);
    expect(screen.getByRole("link", { name: "Add expense" })).toHaveAttribute("href", "/expenses/new?category=eating&returnTo=/budget/eating");
  });

  it("the ⋯ is the Budget row's: Edit, Move money, Remove from budget (R12, R138, D2o)", () => {
    render(<CategoryScreen {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Edit", "Move money", "Remove from budget"]);
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveAttribute("href", "/budget/eating/edit");
    expect(screen.getByRole("menuitem", { name: "Move money" })).toHaveAttribute("href", "/budget/cover?category=eating");
  });

  it("Remove from budget asks nothing and opens the budget with D1r's toast and its Undo (R131)", async () => {
    const removed = { categoryId: "eating", allocations: [{ periodId: "p1", amountPence: 16000 }] };
    actions.removeCategoryFromBudgetAction.mockResolvedValue({ removed, spentPence: 13850 });
    render(<CategoryScreen {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Remove from budget" })));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/budget"));
    expect(JSON.parse(window.sessionStorage.getItem(BUDGET_TOAST)!)).toEqual({ kind: "removed", name: "Eating out & Socialising", spentPence: 13850, removed });
  });

  it("says why on the screen when Remove from budget fails", async () => {
    actions.removeCategoryFromBudgetAction.mockResolvedValue({ error: "That didn't work." });
    render(<CategoryScreen {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Remove from budget" })));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't work.");
  });

  it("a category nothing uses offers Delete category, which asks first like every delete (H4-7)", async () => {
    actions.deleteCategoryAction.mockResolvedValue(undefined);
    render(<CategoryScreen {...base} inUse={null} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Edit", "Move money", "Delete category"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete category" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Eating out & Socialising?" });
    expect(within(dialog).getByRole("button", { name: "Keep it" })).toBeInTheDocument();
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Delete category" })));
    expect(actions.deleteCategoryAction).toHaveBeenCalledWith("eating");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/budget"));
  });

  it("opens on the delete question from the list's Delete, but never for a category in use", () => {
    const { unmount } = render(<CategoryScreen {...base} inUse={null} startDelete />);
    expect(screen.getByRole("alertdialog", { name: "Delete Eating out & Socialising?" })).toBeInTheDocument();
    unmount();
    render(<CategoryScreen {...base} startDelete />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("a category already out of this budget offers only Edit", () => {
    render(<CategoryScreen {...base} category={{ ...eating, removed_from: "2026-11-24" }} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Edit"]);
  });
});

describe("Category screen, nothing spent (D12)", () => {
  it("says so, with Add expense", () => {
    render(<CategoryScreen {...base} figure={{ ...figure, spentPence: 0, leftPence: 16000 }} transactions={[]} />);
    expect(screen.getByText("£160.00")).toBeInTheDocument();
    expect(screen.getByText("£0.00 spent of £160.00 · 11 days left")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nothing spent here yet" })).toBeInTheDocument();
    expect(screen.getByText("Expenses in Eating out & Socialising this budget will show here.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add expense" })).toHaveAttribute("href", "/expenses/new?category=eating&returnTo=/budget/eating");
  });
});
