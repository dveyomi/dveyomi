import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DebtView } from "@/lib/data/debts";

const actions = vi.hoisted(() => ({ saveDebtAction: vi.fn(), deleteDebtAction: vi.fn(), adjustDebtAction: vi.fn() }));
vi.mock("@/app/(app)/budget/debtActions", () => actions);
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/app/(app)/budget/fundActions", () => ({}));

import { DebtsTab } from "./DebtsTab";
import { DebtForm } from "./DebtForm";
import { DebtScreen } from "./DebtScreen";

const TODAY = "2026-12-13";

function debt(over: Partial<DebtView> = {}): DebtView {
  return {
    id: "card",
    name: "Credit card",
    icon: null,
    colour: "3",
    owedPence: 120000,
    paidPence: 22000,
    leftPence: 98000,
    percent: 18.3,
    payBy: null,
    monthlyPence: 10000,
    payments: [{ id: "t1", name: "Credit card payment", date: "2026-11-24", amountPence: 10000, fromFund: null }],
    ruleIds: [],
    rules: [],
    ...over,
  };
}
const zara = debt({ id: "zara", name: "Clearpay · Zara", owedPence: 16000, paidPence: 8000, leftPence: 8000, percent: 50, payBy: "2026-12-23", monthlyPence: null, payments: [] });
const mum = debt({ id: "mum", name: "Owe Mum", owedPence: 50000, paidPence: 20000, leftPence: 30000, percent: 40, monthlyPence: null, payments: [] });

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("G1 · DebtsTab", () => {
  it("counts the months to a pay-by date from the app's today, not the device clock", () => {
    const far = debt({ id: "far", name: "Loan", payBy: "2031-03-05", monthlyPence: null, payments: [] });
    render(<DebtsTab today="2030-12-20" view={{ debts: [far], cleared: [] }} debtCategoryId={null} />);
    expect(screen.getByText("last one 5 Mar")).toBeTruthy();
  });

  it("shows Left to pay with an 8 bar, then the Debts card with Add debt and each debt's 6 bar and line", () => {
    render(<DebtsTab today={TODAY} view={{ debts: [zara, debt(), mum], cleared: [] }} debtCategoryId="cat-debts" />);
    const summary = screen.getByRole("region", { name: "Left to pay" });
    expect(within(summary).getByText("£1,360.00")).toBeTruthy();
    expect(within(summary).getByText("£500 paid off · 3 debts")).toBeTruthy();
    expect(summary.querySelector("[data-progress]")).toHaveClass("h-bar");
    const card = screen.getByRole("region", { name: "Debts" });
    expect(within(card).getByRole("link", { name: "Add debt" })).toHaveAttribute("href", "/budget/debts/new");
    const rows = within(card).getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/budget/debts/") && a.getAttribute("href") !== "/budget/debts/new");
    expect(rows.map((r) => r.getAttribute("href"))).toEqual(["/budget/debts/zara", "/budget/debts/card", "/budget/debts/mum"]);
    expect(rows[1]).toHaveTextContent("£980.00 left");
    expect(rows[1]).toHaveTextContent("£220 of £1,200 paid");
    expect(rows[1]).toHaveTextContent("£100 a month");
    expect(rows[0]).toHaveTextContent("last one 23 Dec");
    expect(rows[2]).toHaveTextContent("No date");
    expect(rows[1].querySelector("[data-progress]")).toHaveClass("h-bar-row");
    expect(screen.getByText(/Log a payment as an expense in your Debts category/)).toBeTruthy();
  });

  it("G2 · the ⋯ menu has Log a payment, Adjust balance, Edit, then Delete debt in red", () => {
    render(<DebtsTab today={TODAY} view={{ debts: [debt()], cleared: [] }} debtCategoryId="cat-debts" />);
    fireEvent.click(screen.getByRole("button", { name: "More for Credit card" }));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Log a payment", "Adjust balance", "Edit", "Delete debt"]);
    expect(items[0].getAttribute("href")).toBe("/expenses/new?category=cat-debts&debt=card&returnTo=%2Fbudget%3Ftab%3Ddebts");
    expect(items[2].getAttribute("href")).toBe("/budget/debts/card/edit");
    expect(items[3]).toHaveClass("text-danger-fg");
    // G2 draws no name at the top of the menu (a category's menu has one, D2).
    expect(screen.getByRole("menu").querySelector("p")).toBeNull();
    // G2's icons: £ for a payment, sliders for the balance.
    expect(items[0].querySelector("[data-icon]")?.getAttribute("data-icon") ?? items[0].innerHTML).toMatch(/pound|lucide-pound/);
  });

  it("adjusts the balance from the sheet, with a toast", async () => {
    actions.adjustDebtAction.mockResolvedValue({});
    render(<DebtsTab today={TODAY} view={{ debts: [debt()], cleared: [] }} debtCategoryId={null} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Credit card" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Adjust balance" }));
    const sheet = screen.getByRole("dialog", { name: "Adjust balance" });
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Left to pay now" }), { target: { value: "950" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Save balance" }));
    await waitFor(() => expect(actions.adjustDebtAction).toHaveBeenCalledWith("card", 95000));
    expect(await screen.findByRole("status")).toHaveTextContent("Balance updated.");
  });

  it("Delete debt asks first", async () => {
    actions.deleteDebtAction.mockResolvedValue({});
    render(<DebtsTab today={TODAY} view={{ debts: [debt()], cleared: [] }} debtCategoryId={null} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Credit card" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete debt" }));
    const ask = screen.getByRole("alertdialog", { name: "Delete Credit card?" });
    fireEvent.click(within(ask).getByRole("button", { name: "Delete debt" }));
    await waitFor(() => expect(actions.deleteDebtAction).toHaveBeenCalledWith("card"));
    expect(await screen.findByRole("status")).toHaveTextContent("Debt deleted.");
  });

  it("Paid off is a row with the count, to its own page", () => {
    const phone = debt({ id: "old", name: "Phone", leftPence: 0, paidPence: 30000, owedPence: 30000, percent: 100 });
    render(<DebtsTab today={TODAY} view={{ debts: [debt()], cleared: [phone] }} debtCategoryId={null} />);
    const row = screen.getByRole("link", { name: /^Paid off/ });
    expect(row).toHaveAttribute("href", "/budget/debts/paid-off");
    expect(row).toHaveTextContent("1");
  });

  it("G6 · no debts: one card with the empty state and Add debt", () => {
    render(<DebtsTab today={TODAY} view={{ debts: [], cleared: [] }} debtCategoryId={null} />);
    expect(screen.queryByRole("region", { name: "Left to pay" })).toBeNull();
    expect(screen.getByRole("heading", { name: "No debts" })).toBeTruthy();
    expect(screen.getByText("If you're paying something off, like a card or Clearpay, add it here to see what's left.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add debt" })).toHaveAttribute("href", "/budget/debts/new");
  });
});

describe("G5 · DebtForm", () => {
  it("is New debt: Name, Colour, then Left to pay now, Monthly payment, Pay off by and Recurring payment in one card", async () => {
    actions.saveDebtAction.mockResolvedValue({});
    render(<DebtForm debt={null} suggestedColour="3" today={TODAY} rules={[{ id: "r1", name: "Barclaycard" }]} />);
    expect(screen.getByRole("heading", { level: 1, name: "New debt" })).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Credit card" } });
    expect(screen.getByRole("button", { name: "Pay off by Optional" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Left to pay now/ }));
    fireEvent.change(within(screen.getByRole("dialog", { name: "Left to pay now" })).getByRole("textbox"), { target: { value: "980" } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: /^Monthly payment/ }));
    fireEvent.change(within(screen.getByRole("dialog", { name: "Monthly payment" })).getByRole("textbox"), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Left to pay now £980.00" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Monthly payment £100.00" })).toBeTruthy();
    // G5 (and F4) draw the plain tip: brand tint, no edge (Task 14).
    expect(screen.getByText("At £100 a month, it's paid off by October 2027.").closest(".bg-accent-tint")).not.toHaveClass("border");
    fireEvent.click(screen.getByRole("button", { name: "Recurring payment Link one" }));
    const pick = screen.getByRole("dialog", { name: "Recurring payment" });
    fireEvent.click(within(pick).getByRole("radio", { name: /Barclaycard/ }));
    fireEvent.click(within(pick).getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Add debt" }));
    await waitFor(() =>
      expect(actions.saveDebtAction).toHaveBeenCalledWith(null, { name: "Credit card", owedPence: 98000, monthlyPence: 10000, payBy: null, icon: "credit-card", colour: "3", ruleId: "r1" }),
    );
    expect(router.push).toHaveBeenCalledWith("/budget?tab=debts");
  });

  it("edits a debt without asking what is owed (Adjust balance does that)", () => {
    render(<DebtForm debt={debt()} suggestedColour="1" today={TODAY} rules={[]} />);
    expect(screen.getByRole("heading", { level: 1, name: "Edit debt" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Left to pay now/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
  });
});

describe("G3 · DebtScreen", () => {
  it("shows the debt, Left to pay, the card with an 8 bar and the plan, the buttons, the recurring row and the payments", () => {
    render(<DebtScreen debt={debt()} today={TODAY} debtCategoryId="cat-debts" />);
    expect(screen.getByRole("link", { name: "Back to debts" })).toHaveAttribute("href", "/budget?tab=debts");
    expect(screen.getByRole("button", { name: "More for Credit card" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Credit card" })).toBeTruthy();
    expect(screen.getByText("£980.00")).toHaveClass("text-hero");
    expect(screen.getByText("£220 paid of £1,200")).toBeTruthy();
    expect(document.querySelector("[data-progress]")).toHaveClass("h-bar");
    // G5 (and F4) draw the plain tip: brand tint, no edge (Task 14).
    expect(screen.getByText("At £100 a month, it's paid off by October 2027.").closest(".bg-accent-tint")).not.toHaveClass("border");
    expect(screen.getByRole("link", { name: "Log a payment" }).getAttribute("href")).toBe("/expenses/new?category=cat-debts&debt=card&returnTo=%2Fbudget%2Fdebts%2Fcard");
    expect(screen.getByRole("button", { name: "Adjust balance" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Recurring payment Link one" })).toHaveAttribute("href", "/budget/debts/card/edit");
    const payments = screen.getByRole("list", { name: "Payments" });
    expect(within(payments).getByText("Credit card payment")).toBeTruthy();
    expect(within(payments).getByText("24 Nov · from your budget")).toBeTruthy();
    expect(within(payments).getByText("−£100.00")).toBeTruthy();
  });

  it("names a linked recurring payment, to its page", () => {
    render(<DebtScreen debt={debt({ ruleIds: ["r1"], rules: [{ id: "r1", name: "Barclaycard" }] })} today={TODAY} debtCategoryId={null} />);
    expect(screen.getByRole("link", { name: "Recurring payment Barclaycard" })).toHaveAttribute("href", "/expenses/recurring/r1");
  });
});
