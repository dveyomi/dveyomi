import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CategoryRow } from "@/lib/data/types";

const action = vi.hoisted(() => ({ saveBudgetAction: vi.fn() }));
vi.mock("@/app/(app)/budget/edit/actions", () => action);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }) }));

import { I18nProvider } from "@/i18n/client";
import { BudgetPlan } from "./BudgetPlan";

const cat = (id: string, name: string, kind: "need" | "want", icon: string): CategoryRow => ({ id, name, kind, icon, colour: null, removed_from: null, user_id: "u" });
const rows = [
  { category: cat("11111111-1111-4111-8111-111111111111", "Grocery", "need", "cart"), amountPence: 40000 },
  { category: cat("22222222-2222-4222-8222-222222222222", "Eating out & Socialising", "want", "utensils"), amountPence: 16000 },
  { category: cat("33333333-3333-4333-8333-333333333333", "Pets", "want", "paw"), amountPence: null },
];
const base = {
  period: { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" },
  today: "2026-12-24",
  fromReview: true,
  incomePence: 428623,
  savingsPence: 40000,
  leftoverPence: 37383,
  rows,
};

beforeEach(() => action.saveBudgetAction.mockReset().mockResolvedValue({ error: "" }));

describe("Set the budget (D8)", () => {
  it("shows the next budget's dates, income, savings and the read-only left over from the last budget", () => {
    render(<BudgetPlan {...base} />);
    expect(screen.getByRole("heading", { level: 1, name: "Next budget" })).toBeInTheDocument();
    expect(screen.getByText("24 Dec – 23 Jan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/review");
    expect(screen.getByLabelText("Income")).toHaveValue("£4,286.23");
    expect(screen.getByLabelText("Savings")).toHaveValue("£400.00");
    const leftover = screen.getByText("Left over").closest("div")!.parentElement!;
    expect(leftover).toHaveTextContent("From your last budget");
    expect(leftover).toHaveTextContent("£373.83");
    expect(screen.queryByLabelText("Left over")).toBeNull();
    expect(screen.getByText("Spending money").parentElement).toHaveTextContent("£4,260.06");
  });

  it("marks Income and Left over with the board's pound icon, Savings with the piggy bank", () => {
    render(<BudgetPlan {...base} />);
    const iconOf = (text: string) => screen.getAllByText(text)[0].closest("div")!.querySelector("svg")!.getAttribute("class");
    expect(iconOf("Income")).toContain("lucide-pound-sterling");
    expect(iconOf("Savings")).toContain("lucide-piggy-bank");
    expect(screen.getByText("Left over").closest("div")!.parentElement!.querySelector("svg")!.getAttribute("class")).toContain("lucide-pound-sterling");
  });

  it("takes the Income and Left over icon from the user's currency: the wallet for NT$, never a £", () => {
    render(
      <I18nProvider locale="en-GB" currency="TWD">
        <BudgetPlan {...base} />
      </I18nProvider>,
    );
    const iconOf = (text: string) => screen.getAllByText(text)[0].closest("div")!.querySelector("svg")!.getAttribute("class");
    expect(iconOf("Income")).toContain("lucide-wallet");
    expect(screen.getByText("Left over").closest("div")!.parentElement!.querySelector("svg")!.getAttribute("class")).toContain("lucide-wallet");
    expect(document.querySelector(".lucide-pound-sterling")).toBeNull();
  });

  it("shows money moved in from savings as its own row, never as left over from the last budget", () => {
    render(<BudgetPlan {...base} leftoverPence={0} fromSavingsPence={7060} />);
    expect(screen.queryByText("Left over")).toBeNull();
    expect(screen.queryByText("From your last budget")).toBeNull();
    const fromSavings = screen.getByText("From savings").closest("div")!.parentElement!;
    expect(fromSavings).toHaveTextContent("Moved into this budget");
    expect(fromSavings).toHaveTextContent("£70.60");
    expect(screen.getByText("Spending money").parentElement).toHaveTextContent("£3,956.83");
  });

  it("shows money moved to savings mid-budget as To savings, never as the last budget going over (D8s)", () => {
    render(<BudgetPlan {...base} toSavings={[{ name: "Emergency savings", amountPence: 5000 }]} />);
    const leftover = screen.getByText("Left over").closest("div")!.parentElement!;
    expect(leftover).toHaveTextContent("£373.83");
    expect(screen.queryByText("Went over")).toBeNull();
    const toSavings = screen.getByText("To savings").closest("div")!.parentElement!;
    expect(toSavings).toHaveTextContent("Emergency savings");
    expect(toSavings).toHaveTextContent("− £50.00");
    expect(screen.getByText("Spending money").parentElement).toHaveTextContent("£4,210.06");
  });

  it("lists every category with its amount, and what is still to give out", () => {
    render(<BudgetPlan {...base} />);
    expect(screen.getByLabelText("Budget for Grocery")).toHaveValue("£400.00");
    expect(screen.getByLabelText("Budget for Pets")).toHaveValue("");
    expect(screen.getByText("£3,700.06 still to give out")).toBeInTheDocument();
    expect(screen.getByText("£560.00 of £4,260.06")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Income"), { target: { value: "4000" } });
    expect(screen.getByText("Spending money").parentElement).toHaveTextContent("£3,973.83");
  });

  it("starts the budget on its first day, saving this budget's figures", async () => {
    render(<BudgetPlan {...base} />);
    fireEvent.change(screen.getByLabelText("Budget for Pets"), { target: { value: "30" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start on Thu 24 Dec" })));
    expect(action.saveBudgetAction).toHaveBeenCalledWith({
      incomePence: 428623,
      savingsPence: 40000,
      scope: "this",
      categories: [
        { id: rows[0].category.id, name: "Grocery", kind: "need", amountPence: 40000 },
        { id: rows[1].category.id, name: "Eating out & Socialising", kind: "want", amountPence: 16000 },
        { id: rows[2].category.id, name: "Pets", kind: "want", amountPence: 3000 },
      ],
    });
  });

  it("later in the budget it saves, and a tip's amount arrives filled in", () => {
    render(<BudgetPlan {...base} today="2027-01-02" fromReview={false} prefill={{ categoryId: rows[1].category.id, amountPence: 18000 }} />);
    expect(screen.getByRole("heading", { level: 1, name: "Edit budget" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/budget");
    expect(screen.getByLabelText("Budget for Eating out & Socialising")).toHaveValue("£180.00");
    expect(screen.getByRole("button", { name: "Save budget" })).toBeInTheDocument();
  });

  it("takes £0 savings and a £0 category as amounts, not mistakes", async () => {
    render(<BudgetPlan {...base} />);
    fireEvent.change(screen.getByLabelText("Savings"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Budget for Grocery"), { target: { value: "0.00" } });
    expect(screen.getByText("Spending money").parentElement).toHaveTextContent("£4,660.06");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start on Thu 24 Dec" })));
    expect(action.saveBudgetAction).toHaveBeenCalledWith(expect.objectContaining({ savingsPence: 0, categories: expect.arrayContaining([expect.objectContaining({ name: "Grocery", amountPence: 0 })]) }));
  });

  it("says what is wrong with an amount it can't read, under that field", () => {
    render(<BudgetPlan {...base} />);
    fireEvent.change(screen.getByLabelText("Budget for Grocery"), { target: { value: "lots" } });
    const grocery = screen.getByLabelText("Budget for Grocery");
    expect(grocery).toHaveAttribute("aria-invalid", "true");
    expect(grocery).toHaveAccessibleDescription("Enter £0.00 or more, e.g. 12.50");
    fireEvent.change(screen.getByLabelText("Income"), { target: { value: "" } });
    expect(screen.getByLabelText("Income")).toHaveAccessibleDescription("Enter an amount greater than £0.00, e.g. 12.50");
    expect(screen.getByRole("button", { name: "Start on Thu 24 Dec" })).toBeDisabled();
  });

  it("over-giving is shown in red", () => {
    render(<BudgetPlan {...base} />);
    fireEvent.change(screen.getByLabelText("Budget for Grocery"), { target: { value: "5000" } });
    expect(screen.getByText("£899.94 more than your spending money")).toBeInTheDocument();
  });
});
