import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DebtView } from "@/lib/data/debts";

const actions = vi.hoisted(() => ({ saveDebtAction: vi.fn(), deleteDebtAction: vi.fn(), adjustDebtAction: vi.fn() }));
vi.mock("@/app/(app)/budget/debtActions", () => actions);
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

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
    payments: [{ id: "t1", name: "Credit card payment", date: "2026-11-24", amountPence: 10000 }],
    ruleIds: [],
    ...over,
  };
}
const zara = debt({ id: "zara", name: "Clearpay · Zara", owedPence: 24000, paidPence: 12000, leftPence: 12000, percent: 50, payBy: "2027-01-05", monthlyPence: null, payments: [] });
const mum = debt({ id: "mum", name: "Owe Mum", owedPence: 50000, paidPence: 20000, leftPence: 30000, percent: 40, monthlyPence: null, payments: [] });

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DebtsTab", () => {
  it("counts the months to a pay-by date from the app's today, not the device clock", () => {
    const far = debt({ id: "far", name: "Loan", payBy: "2031-03-05", monthlyPence: null, payments: [] });
    render(<DebtsTab today="2030-12-20" view={{ debts: [far], cleared: [] }} debtCategoryId={null} />);
    expect(screen.getByText("by 5 Mar")).toBeTruthy();
  });

  it("shows what is left to pay in total, and each debt with its line", () => {
    render(<DebtsTab today={TODAY} view={{ debts: [zara, debt(), mum], cleared: [] }} debtCategoryId="cat-debts" />);
    expect(screen.getByText("£1,400.00")).toBeTruthy();
    expect(screen.getByText("£540 paid off · 3 debts")).toBeTruthy();
    const list = screen.getByRole("list", { name: "Debts" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((r) => r.getAttribute("aria-label"))).toEqual(["Clearpay · Zara", "Credit card", "Owe Mum"]);
    expect(within(rows[1]).getByText("£980.00 left")).toBeTruthy();
    expect(within(rows[1]).getByText("£220 of £1,200 paid")).toBeTruthy();
    expect(within(rows[1]).getByText("£100 a month")).toBeTruthy();
    expect(within(rows[0]).getByText("by 5 Jan")).toBeTruthy();
    expect(within(rows[2]).getByText("No date")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add debt" }).getAttribute("href")).toBe("/budget/debts/new");
  });

  it("offers Log a payment, Adjust balance, Edit and Delete in the ⋯ menu", () => {
    render(<DebtsTab today={TODAY} view={{ debts: [debt()], cleared: [] }} debtCategoryId="cat-debts" />);
    fireEvent.click(screen.getByRole("button", { name: "More for Credit card" }));
    const pay = screen.getByRole("menuitem", { name: "Log a payment" });
    expect(pay.getAttribute("href")).toBe("/expenses/new?category=cat-debts&debt=card&returnTo=%2Fbudget%3Ftab%3Ddebts");
    expect(screen.getByRole("menuitem", { name: "Edit" }).getAttribute("href")).toBe("/budget/debts/card/edit");
    expect(screen.getByRole("menuitem", { name: "Adjust balance" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeTruthy();
  });

  it("adjusts the balance from the sheet", async () => {
    actions.adjustDebtAction.mockResolvedValue({});
    render(<DebtsTab today={TODAY} view={{ debts: [debt()], cleared: [] }} debtCategoryId={null} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Credit card" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Adjust balance" }));
    const sheet = screen.getByRole("dialog", { name: "Adjust balance" });
    fireEvent.change(within(sheet).getByLabelText("Left to pay now"), { target: { value: "950" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Save balance" }));
    await waitFor(() => expect(actions.adjustDebtAction).toHaveBeenCalledWith("card", 95000));
    await waitFor(() => expect(screen.getByText("Balance updated.")).toBeTruthy());
  });

  it("lists paid-off debts apart, and has an empty state", () => {
    render(<DebtsTab today={TODAY} view={{ debts: [], cleared: [debt({ id: "old", name: "Phone", leftPence: 0, paidPence: 30000, owedPence: 30000, percent: 100 })] }} debtCategoryId={null} />);
    expect(screen.getByText("No debts")).toBeTruthy();
    const paidOff = screen.getByRole("list", { name: "Paid off" });
    expect(within(paidOff).getByText("Phone")).toBeTruthy();
  });
});

describe("DebtForm", () => {
  it("adds a debt with what is left, a monthly payment and the payoff month", async () => {
    actions.saveDebtAction.mockResolvedValue({});
    render(<DebtForm debt={null} suggestedColour="3" today={TODAY} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Credit card" } });
    fireEvent.change(screen.getByLabelText("Left to pay now"), { target: { value: "980" } });
    fireEvent.change(screen.getByLabelText("Monthly payment (optional)"), { target: { value: "100" } });
    expect(screen.getByText("At £100 a month, it's paid off by October 2027.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add debt" }));
    await waitFor(() =>
      expect(actions.saveDebtAction).toHaveBeenCalledWith(null, { name: "Credit card", owedPence: 98000, monthlyPence: 10000, payBy: null, icon: "bank", colour: "3" }),
    );
    expect(router.push).toHaveBeenCalledWith("/budget?tab=debts");
  });

  it("edits a debt without asking what is owed (Adjust balance does that)", () => {
    render(<DebtForm debt={debt()} suggestedColour="1" today={TODAY} />);
    expect(screen.queryByLabelText("Left to pay now")).toBeNull();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
  });
});

describe("DebtScreen", () => {
  it("shows what is left, progress, the plan and the payments", () => {
    render(<DebtScreen debt={debt()} today={TODAY} debtCategoryId="cat-debts" />);
    expect(screen.getByText("£980.00")).toBeTruthy();
    expect(screen.getByText("£220 of £1,200 paid")).toBeTruthy();
    expect(screen.getByText("At £100 a month, it's paid off by October 2027.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Log a payment" }).getAttribute("href")).toBe(
      "/expenses/new?category=cat-debts&debt=card&returnTo=%2Fbudget%2Fdebts%2Fcard",
    );
    const payments = screen.getByRole("list", { name: "Payments" });
    expect(within(payments).getByText("Credit card payment")).toBeTruthy();
    expect(within(payments).getByText("24 Nov · from your budget")).toBeTruthy();
  });
});
