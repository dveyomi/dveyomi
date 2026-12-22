import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ExpenseTxn } from "@/lib/data/expenses";
import { CategoryLooksProvider } from "./CategoryLooks";
import { TransactionList } from "./TransactionList";

const base = { categoryId: "eat", categoryName: "Eating out & Socialising", categoryKind: "want" as const, fundId: null, fundName: null, automatic: false, paidWith: "card" as const, cash: null, source: { kind: "budget" as const } };
const txns: ExpenseTxn[] = [
  { ...base, id: "a", name: "Pret A Manger", amountPence: 640, date: "2026-12-13" },
  { ...base, id: "b", name: "Costa", amountPence: 300, date: "2026-12-13", paidWith: "cash", cash: { currency: "TWD", amount: 8000 } },
  { ...base, id: "c", name: "Sainsbury's", amountPence: 4180, date: "2026-12-12", fundName: "Holiday" },
  { ...base, id: "d", name: "Netflix", amountPence: 1099, date: "2026-12-12", automatic: true },
];
const totals = new Map([["2026-12-13", 940], ["2026-12-12", 4180]]);

function renderIt() {
  render(
    <CategoryLooksProvider categories={[{ id: "eat", name: "Eating out & Socialising", kind: "want", icon: "utensils" }]}>
      <TransactionList txns={txns} dayTotals={totals} today="2026-12-13" returnTo="/expenses" />
    </CategoryLooksProvider>,
  );
}

describe("TransactionList (B1 Recent, B5, trip lists)", () => {
  it("groups by day under a ds DayHeader with the day's total, Today and Yesterday named", () => {
    renderIt();
    expect(screen.getByRole("heading", { name: "Today · Sun 13 Dec" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Yesterday · Sat 12 Dec" })).toBeInTheDocument();
    expect(screen.getByText("£9.40")).toBeInTheDocument();
  });

  it("each expense is a ds ExpenseRow opening its edit form, with how it was paid under the amount", () => {
    renderIt();
    const rows = document.querySelectorAll("[data-expense-row]");
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveAttribute("href", "/expenses/a?returnTo=%2Fexpenses");
    expect(within(rows[0] as HTMLElement).getByText("Card")).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText(/Cash\s+NT\$80/)).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText("From Holiday")).toBeInTheDocument();
    // R38a: a payment added on its due day says Automatic where the account line goes, and asks nothing.
    expect(within(rows[3] as HTMLElement).getByText("Automatic")).toHaveClass("text-caption", "text-muted");
    expect(within(rows[3] as HTMLElement).getByText("Eating out & Socialising")).toBeInTheDocument();
  });

  it("puts dividers between a day's rows, never across days", () => {
    renderIt();
    const items = screen.getAllByRole("listitem");
    expect(items[0]).not.toHaveClass("border-t");
    expect(items[1]).toHaveClass("border-t", "border-border");
    expect(items[2]).not.toHaveClass("border-t");
  });
});
