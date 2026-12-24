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

describe("WithdrawalForm (H3-14)", () => {
  const initial = { date: "2026-12-10", currency: "THB", localAmount: null, homeAmount: null, note: "" };
  const TRIP = { fundId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Taiwan", startDate: "2026-12-04", endDate: "2027-01-15", balancePence: 161760 };

  it("during a trip with its own money: what you got, what your bank took, the rate, Paid from the trip, and what moves", async () => {
    render(<WithdrawalForm id={null} initial={{ ...initial, date: "2026-12-13", currency: "TWD" }} today="2026-12-13" used={false} tripMoney={[TRIP]} />);
    expect(screen.getByText("What you got from the machine")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "What you got from the machine" }), { target: { value: "5000" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Your bank took" }), { target: { value: "122.40" } });
    expect(screen.getByText("£1 = NT$40.85 · fees included. Cash you spend from this is counted in pounds at this rate.")).toBeInTheDocument();
    const from = screen.getByRole("group", { name: "Paid from" });
    expect(within(from).getByRole("button", { name: "Taiwan trip" })).toHaveAttribute("aria-pressed", "true");
    expect(within(from).getByRole("button", { name: "My monthly budget" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Date Today, 13 Dec" })).toBeInTheDocument();
    expect(screen.getByText("£122.40 moves from your Taiwan trip's money into your cash. The trip's money goes to £1,495.20. Your monthly budget stays as it is.")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Take out cash" })));
    expect(actions.saveWithdrawalAction).toHaveBeenLastCalledWith(null, expect.objectContaining({ localAmount: 500000, homeAmount: 12240, fundId: TRIP.fundId }));
    fireEvent.click(within(from).getByRole("button", { name: "My monthly budget" }));
    expect(screen.getByText("£122.40 moves from your monthly budget into your cash.")).toBeInTheDocument();
  });

  it("outside any trip with money, it's paid from the monthly budget", () => {
    render(<WithdrawalForm id={null} initial={initial} used={false} tripMoney={[{ ...TRIP, startDate: "2027-04-04", endDate: "2027-04-18" }]} />);
    expect(screen.getByRole("button", { name: "My monthly budget" })).toHaveAttribute("aria-pressed", "true");
  });

  it("on a trip whose pot holds nothing, it's paid from the monthly budget", () => {
    render(<WithdrawalForm id={null} initial={{ ...initial, date: "2026-12-13", currency: "TWD" }} today="2026-12-13" used={false} tripMoney={[{ ...TRIP, balancePence: 0 }]} />);
    const from = screen.getByRole("group", { name: "Paid from" });
    expect(within(from).getByRole("button", { name: "My monthly budget" })).toHaveAttribute("aria-pressed", "true");
    expect(within(from).getByRole("button", { name: "Taiwan trip" })).toHaveAttribute("aria-pressed", "false");
  });

  it("moves to the monthly budget once the amount is more than the trip's pot holds", () => {
    render(<WithdrawalForm id={null} initial={{ ...initial, date: "2026-12-13", currency: "TWD" }} today="2026-12-13" used={false} tripMoney={[{ ...TRIP, balancePence: 5000 }]} />);
    const from = screen.getByRole("group", { name: "Paid from" });
    fireEvent.change(screen.getByRole("textbox", { name: "What you got from the machine" }), { target: { value: "1000" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Your bank took" }), { target: { value: "24.50" } });
    expect(within(from).getByRole("button", { name: "Taiwan trip" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(screen.getByRole("textbox", { name: "Your bank took" }), { target: { value: "122.40" } });
    expect(within(from).getByRole("button", { name: "My monthly budget" })).toHaveAttribute("aria-pressed", "true");
  });

  it("won't take cash from a trip's pot picked by hand that holds too little, and says how much it holds", async () => {
    render(<WithdrawalForm id={null} initial={{ ...initial, date: "2026-12-13", currency: "TWD" }} today="2026-12-13" used={false} tripMoney={[{ ...TRIP, balancePence: 0 }]} />);
    fireEvent.change(screen.getByRole("textbox", { name: "What you got from the machine" }), { target: { value: "5000" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Your bank took" }), { target: { value: "122.40" } });
    fireEvent.click(within(screen.getByRole("group", { name: "Paid from" })).getByRole("button", { name: "Taiwan trip" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Take out cash" })));
    expect(actions.saveWithdrawalAction).not.toHaveBeenCalled();
    expect(screen.getByText("Taiwan holds £0.00. Choose My monthly budget, or add money to Taiwan first.")).toBeInTheDocument();
  });

  it("on a trip with no budget, Paid from is shown as My monthly budget, not a choice (H3-14n, R141)", async () => {
    render(<WithdrawalForm id={null} initial={{ ...initial, date: "2026-12-13", currency: "TWD" }} today="2026-12-13" used={false} tripMoney={[TRIP]} fromBudgetOnly />);
    expect(screen.queryByRole("group", { name: "Paid from" })).toBeNull();
    const row = screen.getByTestId("paid-from");
    expect(row).toHaveTextContent("Paid from");
    expect(row).toHaveTextContent("My monthly budget");
    expect(within(row).queryByRole("button")).toBeNull();
    expect(screen.getByText("This isn’t spending yet. Your Left to spend goes down when you log what you pay for in cash.")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "What you got from the machine" }), { target: { value: "5000" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Your bank took" }), { target: { value: "122.40" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Take out cash" })));
    expect(actions.saveWithdrawalAction).toHaveBeenCalledWith(null, expect.objectContaining({ fundId: null }));
  });

  it("the currency is a row that opens a list", () => {
    render(<WithdrawalForm id={null} initial={initial} used={false} />);
    fireEvent.click(screen.getByRole("button", { name: /^Currency/ }));
    expect(screen.getByRole("dialog", { name: "Currency" })).toBeInTheDocument();
  });

  it("in the home currency asks for one amount", () => {
    render(<WithdrawalForm id={null} initial={{ ...initial, currency: "GBP" }} used={false} />);
    expect(screen.getByRole("textbox", { name: "Amount" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your bank took" })).not.toBeInTheDocument();
  });

  it("once used, only the note can change and it can't be deleted", () => {
    render(<WithdrawalForm id={W1} initial={{ ...initial, localAmount: 500000, homeAmount: 11000 }} used />);
    expect(screen.getByText("Some of this cash is already spent, so only the note can change.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "What you got from the machine" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Your bank took" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^Date/ })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Note (optional)" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Delete withdrawal" })).not.toBeInTheDocument();
  });

  it("shows a server problem on its field", async () => {
    actions.saveWithdrawalAction.mockResolvedValueOnce({ error: "Enter what your bank charged.", field: "homeAmount" });
    render(<WithdrawalForm id={null} initial={{ ...initial, localAmount: 500000, homeAmount: 11000 }} used={false} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Take out cash" })));
    expect(screen.getByRole("textbox", { name: "Your bank took" })).toHaveAttribute("aria-invalid", "true");
  });
});

describe("LeftoverCashSheet", () => {
  it("spent: sends the category", async () => {
    render(<LeftoverCashSheet pot={THB} categories={categories} open onClose={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: /^I spent it/ }));
    fireEvent.click(within(screen.getByRole("group", { name: "Category" })).getByRole("button", { name: "Eating out" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirm" })));
    expect(actions.closeCashAction).toHaveBeenCalledWith({ currency: "THB", how: "spent", categoryId: FOOD, homeReceived: null });
  });

  it("reads like the trip's question (H4-8): one Confirm, and the sheet's own Cancel closes it (R17, audit 24 Dec)", () => {
    render(<LeftoverCashSheet pot={THB} categories={categories} open onClose={() => {}} />);
    expect(screen.getByRole("radio", { name: /^I spent it/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^I changed it back/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
  });

  it("exchanged: shows the loss and sends what came back", async () => {
    render(<LeftoverCashSheet pot={THB} categories={categories} open onClose={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: /^I changed it back/ }));
    fireEvent.click(within(screen.getByRole("group", { name: "Category" })).getByRole("button", { name: "Eating out" }));
    expect(screen.getByRole("textbox", { name: "You got back" })).toHaveAttribute("placeholder", "£0.00"); // its currency shows (fix round 1)
    fireEvent.change(screen.getByRole("textbox", { name: "You got back" }), { target: { value: "100" } });
    expect(screen.getByText("Loss of £5.60, added as an expense.")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirm" })));
    expect(actions.closeCashAction).toHaveBeenCalledWith({ currency: "THB", how: "exchanged", categoryId: FOOD, homeReceived: 10000 });
  });
});
