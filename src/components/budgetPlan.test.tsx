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

/** D8's top card: "Spending money for this budget" and its split (R124). */
const card = () => screen.getByText("Spending money for this budget").closest("section")!;

/** jsdom has no IntersectionObserver: this one lets a test say whether the top card is in view. */
let seeCard: (visible: boolean) => void = () => {};
class FakeObserver {
  constructor(private cb: IntersectionObserverCallback) {
    seeCard = (visible) => act(() => this.cb([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
  }
  observe() {}
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  action.saveBudgetAction.mockReset().mockResolvedValue({ error: "" });
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});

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
    expect(card()).toHaveTextContent("£4,260.06");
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
    expect(card()).toHaveTextContent("£3,956.83");
  });

  it("shows money moved to savings mid-budget as To savings, never as the last budget going over (D8s)", () => {
    render(<BudgetPlan {...base} toSavings={[{ name: "Emergency savings", amountPence: 5000 }]} />);
    const leftover = screen.getByText("Left over").closest("div")!.parentElement!;
    expect(leftover).toHaveTextContent("£373.83");
    expect(screen.queryByText("Went over")).toBeNull();
    const toSavings = screen.getByText("To savings").closest("div")!.parentElement!;
    expect(toSavings).toHaveTextContent("Emergency savings");
    expect(toSavings).toHaveTextContent("− £50.00");
    expect(card()).toHaveTextContent("£4,210.06");
  });

  it("shows the total first, split into what's in categories and what's for anything, then where it comes from (R124)", () => {
    render(<BudgetPlan {...base} />);
    expect(card()).toHaveTextContent("£4,260.06");
    expect(card()).toHaveTextContent("£560.00 in categories");
    expect(card()).toHaveTextContent("£3,700.06 for anything");
    expect(card().querySelector("[data-progress]")).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Where it comes from" })).toBeInTheDocument();
    expect(screen.getByLabelText("Budget for Grocery")).toHaveValue("£400.00");
    expect(screen.getByLabelText("Budget for Pets")).toHaveValue("");
    // Neutral: money not in a category isn't a problem, so there's no "still to give out" warning.
    expect(screen.queryByText(/still to give out/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Income"), { target: { value: "4000" } });
    expect(card()).toHaveTextContent("£3,973.83");
  });

  it("when the card scrolls away, a slim bar above Start says what's not in a category yet, as you type (D8b)", () => {
    render(<BudgetPlan {...base} />);
    expect(screen.queryByText("not in a category yet", { exact: false })).toBeNull();
    seeCard(false);
    expect(screen.getByRole("status")).toHaveTextContent("£3,700.06 not in a category yet");
    fireEvent.change(screen.getByLabelText("Budget for Pets"), { target: { value: "700" } });
    expect(screen.getByRole("status")).toHaveTextContent("£3,000.06 not in a category yet");
    seeCard(true);
    expect(screen.queryByText("not in a category yet", { exact: false })).toBeNull();
  });

  it("with no categories, all of it is free for anything: no bar, no split, an invitation (D8e)", () => {
    render(<BudgetPlan {...base} rows={[]} />);
    expect(card()).toHaveTextContent("All of it is free to spend on anything.");
    expect(card().querySelector("[data-progress]")).toBeNull();
    expect(screen.queryByText(/in categories/)).toBeNull();
    expect(screen.getByText("Give some of it a job, like rent or groceries. Anything you don’t plan stays free to spend.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a category" })).toHaveAttribute("href", "/budget/categories/new");
    expect(screen.queryByRole("link", { name: "Add category" })).toBeNull();
    seeCard(false);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("with nothing entered, says what to do, and Start stays off until there's an income (D8z)", () => {
    render(<BudgetPlan {...base} incomePence={0} savingsPence={0} leftoverPence={0} rows={[]} />);
    expect(card()).toHaveTextContent("£0.00");
    expect(card()).toHaveTextContent("Add your income below and this fills in.");
    expect(screen.getByLabelText("Income")).toHaveValue("");
    expect(screen.getByLabelText("Income")).toHaveAttribute("placeholder", "£0.00");
    expect(screen.getByLabelText("Income")).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Start on Thu 24 Dec" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Income"), { target: { value: "2000" } });
    expect(screen.getByRole("button", { name: "Start on Thu 24 Dec" })).toBeEnabled();
  });

  it("a budget moved off its payday says why in one line (D8m, R122)", () => {
    render(<BudgetPlan {...base} period={{ start: "2026-12-18", end: "2027-01-21", nextStart: "2027-01-22" }} today="2026-12-18" moved={{ month: "2026-12", day: 20, weekday: 0 }} />);
    expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === "Starts Fri 18 Dec: your December pay day, the 20th, is a Sunday.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start on Fri 18 Dec" })).toBeInTheDocument();
  });

  it("a bank holiday is named", () => {
    render(<BudgetPlan {...base} moved={{ month: "2026-12", day: 28, holiday: "Boxing Day" }} />);
    expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === "Starts Thu 24 Dec: your December pay day, the 28th, is Boxing Day.")).toBeInTheDocument();
  });

  it("money moved to a fund since deleted still says where it went", () => {
    render(<BudgetPlan {...base} toSavings={[{ name: null, amountPence: 5000 }]} />);
    const toSavings = screen.getByText("To savings").closest("div")!.parentElement!;
    expect(toSavings).toHaveTextContent("A deleted fund");
    expect(toSavings).toHaveTextContent("− £50.00");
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
    expect(card()).toHaveTextContent("£4,660.06");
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
    expect(screen.getByText("£899.94 more than your spending money")).toHaveClass("text-danger-fg");
    expect(card()).not.toHaveTextContent("for anything");
  });
});
