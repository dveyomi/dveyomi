import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DayHeader } from "./DayHeader";
import { ExpenseRow } from "./ExpenseRow";

const expense = { id: "1", amountPence: 640, date: "2026-12-13", categoryId: "c", fundId: null, name: "Pret A Manger", categoryName: "Eating out & Socialising" };

describe("ExpenseRow", () => {
  it("is 64: icon, name over category, amount over how it was paid", () => {
    const { container } = render(<ExpenseRow expense={expense} icon="utensils" colour={5} paidWith="Card" />);
    expect(container.querySelector("[data-expense-row]")).toHaveClass("h-row");
    expect(screen.getByText("Pret A Manger")).toHaveClass("text-row", "font-medium", "truncate");
    expect(screen.getByText("Eating out & Socialising")).toHaveClass("text-caption", "text-muted");
    expect(screen.getByText("£6.40")).toHaveClass("font-semibold");
    expect(screen.getByText("Card")).toHaveClass("text-caption", "text-muted");
  });

  it("links to the expense when given href", () => {
    render(<ExpenseRow expense={expense} icon="utensils" colour={5} paidWith="Cash NT$80" href="/expenses/1" />);
    expect(screen.getByRole("link", { name: /Pret A Manger/ })).toHaveAttribute("href", "/expenses/1");
  });
});

describe("ExpenseRow on a category's screen (D3)", () => {
  it("puts how it was paid under the name and the date under the amount", () => {
    render(<ExpenseRow expense={expense} icon="utensils" colour={5} paidWith="Today" detail="Card" />);
    const row = document.querySelector("[data-expense-row]")!;
    expect(row.textContent).toBe("Pret A MangerCard£6.40Today");
    expect(screen.queryByText("Eating out & Socialising")).toBeNull();
  });
});

describe("DayHeader", () => {
  it("today reads 'Today · Sun 13 Dec' with the day's total on the right", () => {
    const { container } = render(<DayHeader date="2026-12-13" today="2026-12-13" totalPence={640} />);
    expect(screen.getByText("Today · Sun 13 Dec")).toBeInTheDocument();
    expect(screen.getByText("£6.40")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("text-caption", "font-semibold", "text-muted");
  });

  it("yesterday reads 'Yesterday · Sat 12 Dec', then plain dates", () => {
    const { rerender } = render(<DayHeader date="2026-12-12" today="2026-12-13" totalPence={2000} />);
    expect(screen.getByText("Yesterday · Sat 12 Dec")).toBeInTheDocument();
    rerender(<DayHeader date="2026-12-11" today="2026-12-13" totalPence={2000} />);
    expect(screen.getByText("Fri 11 Dec")).toBeInTheDocument();
  });
});

describe("DayHeader as a group header (E1, E2)", () => {
  it("takes a title instead of a date, with the group's total on the right", () => {
    const { container } = render(<DayHeader title="Left to pay · by 23 Dec" totalPence={12298} />);
    expect(screen.getByRole("heading", { name: "Left to pay · by 23 Dec" })).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("text-caption", "font-semibold", "text-muted");
    expect(container.firstElementChild).toHaveTextContent("£122.98");
  });

  it("can go without a total (Paused)", () => {
    const { container } = render(<DayHeader title="Paused" />);
    expect(container.firstElementChild).toHaveTextContent(/^Paused$/);
  });
});
