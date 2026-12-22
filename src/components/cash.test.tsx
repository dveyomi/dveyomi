import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CashPot } from "@/lib/data/cash";

const actions = vi.hoisted(() => ({
  saveWithdrawalAction: vi.fn<(id: unknown, raw: unknown) => Promise<{ error: string; field?: string } | undefined>>(async () => undefined),
  deleteWithdrawalAction: vi.fn<(id: unknown) => Promise<{ error?: string }>>(async () => ({})),
  closeCashAction: vi.fn<(raw: unknown) => Promise<{ error: string; field?: string } | undefined>>(async () => undefined),
}));
vi.mock("@/app/(app)/expenses/cash/actions", () => actions);
vi.mock("@/app/(app)/expenses/actions", () => ({ undoDeleteExpenseAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { CashPots } from "./CashPots";
import { keepExpenseToast } from "./expenseToast";
import { LeftoverCashSheet } from "./LeftoverCashSheet";
import { WithdrawalForm } from "./WithdrawalForm";

const W1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FOOD = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const categories = [{ id: FOOD, name: "Eating out", kind: "want" as const }];

const THB: CashPot = {
  currency: "THB",
  leftLocal: 480000,
  leftHome: 10560,
  withdrawals: [
    { id: W1, date: "2026-12-10", createdAt: "2026-12-10T08:00:00Z", localAmount: 500000, homeAmount: 11000, leftLocal: 480000, leftHome: 10560, currency: "THB", note: null, fundId: null, used: true },
  ],
  spends: [{ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Lunch", date: "2026-12-10", local: 20000, home: 440 }],
};

beforeEach(() => Object.values(actions).forEach((f) => f.mockClear()));

describe("CashPots", () => {
  it("shows the Deleted toast with Undo for a cash spend deleted from its screen (B1d)", () => {
    window.history.replaceState(null, "", "/expenses/cash");
    keepExpenseToast({ kind: "deleted", name: "Lunch", amountPence: 440, date: "2026-12-10", categoryName: "Eating out", deleted: { transaction: { id: "t" } } }, "/expenses/cash");
    render(<CashPots pots={[THB]} categories={categories} today="2026-12-13" />);
    expect(screen.getByRole("status")).toHaveTextContent("Deleted · Lunch £4.40");
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });

  it("shows each pot with what's left and what it cost, its withdrawals with their rate, and what was spent", () => {
    render(<CashPots pots={[THB]} categories={categories} />);
    const pot = screen.getByRole("region", { name: "Cash · THB" });
    expect(pot).toHaveTextContent("฿4,800.00 left · cost £105.60");
    const withdrawal = within(pot).getByRole("link", { name: /฿5,000.00 for £110.00/ });
    expect(withdrawal).toHaveAttribute("href", `/expenses/cash/${W1}`);
    expect(withdrawal).toHaveTextContent("£1 = 45.45 THB");
    expect(withdrawal).toHaveTextContent("฿4,800.00 left");
    expect(within(pot).getByRole("link", { name: /Lunch/ })).toHaveTextContent("฿200.00 · £4.40");
  });

  it("with no cash, explains how cash works and offers Take out cash", () => {
    render(<CashPots pots={[]} categories={categories} />);
    expect(screen.getByText("No cash yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Take out cash" })).toHaveAttribute("href", "/expenses/cash/new");
  });

  it("opens the leftover sheet from a pot that still has cash", () => {
    render(<CashPots pots={[THB]} categories={categories} />);
    fireEvent.click(screen.getByRole("button", { name: "Leftover cash…" }));
    expect(screen.getByRole("dialog", { name: "Leftover THB cash" })).toHaveTextContent("฿4,800.00 left, which cost £105.60.");
  });
});

describe("WithdrawalForm", () => {
  const initial = { date: "2026-12-10", currency: "THB", localAmount: null, homeAmount: null, note: "" };

  it("during a trip with its own money, cash is paid from the trip's money by default", async () => {
    const TRIP = { fundId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Taiwan", startDate: "2026-12-04", endDate: "2027-01-15" };
    render(<WithdrawalForm id={null} initial={{ ...initial, currency: "TWD" }} used={false} tripMoney={[TRIP]} />);
    expect(screen.getByLabelText("Paid from")).toHaveValue(TRIP.fundId);
    expect(screen.getByText("Cash you spend from it comes out of the Taiwan trip's money.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("You got"), { target: { value: "5,000" } });
    fireEvent.change(screen.getByLabelText("Your bank charged"), { target: { value: "122.40" } });
    await act(async () => {
      fireEvent.submit(screen.getByLabelText("You got").closest("form")!);
    });
    expect(actions.saveWithdrawalAction).toHaveBeenLastCalledWith(null, expect.objectContaining({ fundId: TRIP.fundId }));
    fireEvent.change(screen.getByLabelText("Paid from"), { target: { value: "" } });
    expect(screen.getByText("Cash you spend from it counts in your monthly budget.")).toBeInTheDocument();
  });

  it("outside any trip with money, it's paid from the monthly budget", () => {
    const TRIP = { fundId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Japan", startDate: "2027-04-04", endDate: "2027-04-18" };
    render(<WithdrawalForm id={null} initial={initial} used={false} tripMoney={[TRIP]} />);
    expect(screen.getByLabelText("Paid from")).toHaveValue("");
  });

  it("shows the rate as you type, and sends hundredths", async () => {
    render(<WithdrawalForm id={null} initial={initial} used={false} />);
    fireEvent.change(screen.getByLabelText("You got"), { target: { value: "5,000" } });
    fireEvent.change(screen.getByLabelText("Your bank charged"), { target: { value: "110" } });
    expect(screen.getByText("Rate: £1 = 45.45 THB")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(actions.saveWithdrawalAction).toHaveBeenCalledWith(null, { date: "2026-12-10", currency: "THB", localAmount: 500000, homeAmount: 11000, note: "" });
  });

  it("in the home currency asks for one amount", () => {
    render(<WithdrawalForm id={null} initial={{ ...initial, currency: "GBP" }} used={false} />);
    expect(screen.getByLabelText("Amount")).toBeInTheDocument();
    expect(screen.queryByLabelText("Your bank charged")).not.toBeInTheDocument();
  });

  it("once used, only the note can change and it can't be deleted", () => {
    render(<WithdrawalForm id={W1} initial={{ ...initial, localAmount: 500000, homeAmount: 11000 }} used />);
    expect(screen.getByText("Some of this cash is already spent, so only the note can change.")).toBeInTheDocument();
    expect(screen.getByLabelText("You got")).toBeDisabled();
    expect(screen.getByLabelText("Your bank charged")).toBeDisabled();
    expect(screen.getByLabelText("Currency")).toBeDisabled();
    expect(screen.getByLabelText("Date")).toBeDisabled();
    expect(screen.getByLabelText("Note")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Delete withdrawal" })).not.toBeInTheDocument();
  });

  it("shows a server problem on its field", async () => {
    actions.saveWithdrawalAction.mockResolvedValueOnce({ error: "Enter what your bank charged.", field: "homeAmount" });
    render(<WithdrawalForm id={null} initial={{ ...initial, localAmount: 500000, homeAmount: 11000 }} used={false} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(screen.getByLabelText("Your bank charged")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("LeftoverCashSheet", () => {
  it("spent: sends the category", async () => {
    render(<LeftoverCashSheet pot={THB} categories={categories} open onClose={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: /I spent it but didn't log it/ }));
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: FOOD } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Done" })));
    expect(actions.closeCashAction).toHaveBeenCalledWith({ currency: "THB", how: "spent", categoryId: FOOD, homeReceived: null });
  });

  it("exchanged: shows the loss and sends what came back", async () => {
    render(<LeftoverCashSheet pot={THB} categories={categories} open onClose={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: /I exchanged it back/ }));
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: FOOD } });
    fireEvent.change(screen.getByLabelText("You got back"), { target: { value: "100" } });
    expect(screen.getByText("Loss of £5.60, added as an expense.")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Done" })));
    expect(actions.closeCashAction).toHaveBeenCalledWith({ currency: "THB", how: "exchanged", categoryId: FOOD, homeReceived: 10000 });
  });
});
