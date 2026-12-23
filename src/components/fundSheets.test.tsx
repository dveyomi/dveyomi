import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// FA1, FA2 (R132) and Move to another fund, on ds.

const actions = vi.hoisted(() => ({
  addToFundAction: vi.fn(),
  withdrawFromFundAction: vi.fn(),
  moveBetweenFundsAction: vi.fn(),
  undoAddToFundAction: vi.fn(),
  undoFundChangeAction: vi.fn(),
}));
vi.mock("@/app/(app)/budget/fundActions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { FundMoneySheet, FundMoveSheet } from "./FundMoneySheet";

const emergency = { id: "e", name: "Emergency savings", balancePence: 190000, targetPence: 500000 };
const investment = { id: "i", name: "Investment", balancePence: 10000, targetPence: null };
const today = "2026-12-13";

beforeEach(() => {
  for (const f of Object.values(actions)) f.mockReset();
});

const amount = () => screen.getByRole("textbox", { name: "Amount" });

describe("FA1 · Add money asks where it's from", () => {
  it("defaults to this month's spending money, shows Left to spend going down, and adds with an Undo toast", async () => {
    actions.addToFundAction.mockResolvedValue({ id: "add-1" });
    const onDone = vi.fn();
    render(<FundMoneySheet fund={emergency} kind="contribution" today={today} leftToSpendPence={235698} onClose={() => {}} onDone={onDone} />);
    expect(screen.getByRole("dialog", { name: "Add money to Emergency savings" })).toBeInTheDocument();
    expect(screen.getByText("of £5,000 target")).toBeInTheDocument();
    fireEvent.change(amount(), { target: { value: "100" } });
    const group = screen.getByRole("radiogroup", { name: "Where is it from?" });
    expect(screen.getByRole("radio", { name: /From this month’s spending money/ })).toHaveAttribute("aria-checked", "true");
    expect(group).toHaveTextContent("Left to spend goes down: £2,356.98 → £2,256.98");
    expect(group).toHaveTextContent("A gift, a bonus, savings in the bank. Your budget stays as it is");
    expect(screen.getByRole("button", { name: /Date/ })).toHaveTextContent("Today");
    fireEvent.click(screen.getByRole("button", { name: "Add £100.00" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(actions.addToFundAction).toHaveBeenCalledWith("e", { amountPence: 10000, date: today, note: "", source: "spending" });
    expect(onDone).toHaveBeenCalledWith({ kind: "added", id: "add-1", amountPence: 10000, name: "Emergency savings", fromSpending: true });
  });

  it("past what's left to spend, says so and picks Money I already had", () => {
    render(<FundMoneySheet fund={emergency} kind="contribution" today={today} leftToSpendPence={5000} onClose={() => {}} onDone={() => {}} />);
    fireEvent.change(amount(), { target: { value: "100" } });
    const spending = screen.getByRole("radio", { name: /From this month’s spending money/ });
    expect(spending).toBeDisabled();
    expect(spending).toHaveTextContent("That’s more than the £50.00 left to spend");
    expect(screen.getByRole("radio", { name: /Money I already had/ })).toHaveAttribute("aria-checked", "true");
  });
});

describe("FA2 · Withdraw asks where it goes", () => {
  it("adds to this month's spending money by default, with Left to spend going up", async () => {
    actions.withdrawFromFundAction.mockResolvedValue({ undoId: "u-1" });
    const onDone = vi.fn();
    render(<FundMoneySheet fund={emergency} kind="withdrawal" today={today} leftToSpendPence={235698} onClose={() => {}} onDone={onDone} />);
    expect(screen.getByRole("dialog", { name: "Withdraw from Emergency savings" })).toBeInTheDocument();
    expect(screen.getByText("of £1,900.00 saved")).toBeInTheDocument();
    // FA2's curly apostrophe, as the board and FA1's card.
    expect(screen.getByRole("radio", { name: /^Add to this month’s spending money/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.change(amount(), { target: { value: "100" } });
    const group = screen.getByRole("radiogroup", { name: "Where does it go?" });
    expect(group).toHaveTextContent("Add to this month’s spending money");
    expect(group).toHaveTextContent("Left to spend goes up: £2,356.98 → £2,456.98");
    expect(group).toHaveTextContent("Spent outside Pocket or moved to your bank. Your budget stays as it is");
    fireEvent.click(screen.getByRole("radio", { name: /Just take it out/ }));
    fireEvent.click(screen.getByRole("button", { name: "Withdraw £100.00" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(actions.withdrawFromFundAction).toHaveBeenCalledWith("e", { amountPence: 10000, date: today, note: "", destination: "out" });
    expect(onDone).toHaveBeenCalledWith({ kind: "withdrawn", undoId: "u-1", amountPence: 10000, name: "Emergency savings", toSpending: false });
  });

  it("can't take more than the fund holds: the amount field says so", () => {
    render(<FundMoneySheet fund={emergency} kind="withdrawal" today={today} leftToSpendPence={235698} onClose={() => {}} onDone={() => {}} />);
    fireEvent.change(amount(), { target: { value: "2000" } });
    expect(amount()).toHaveAccessibleDescription("That's more than the £1,900.00 it holds");
    expect(screen.getByRole("button", { name: "Withdraw £2,000.00" })).toBeDisabled();
  });
});

describe("Move to another fund", () => {
  it("moves to the fund picked, with an Undo toast", async () => {
    actions.moveBetweenFundsAction.mockResolvedValue({ undoId: "u-2" });
    const onDone = vi.fn();
    render(<FundMoveSheet fund={emergency} others={[investment]} today={today} onClose={() => {}} onDone={onDone} />);
    expect(screen.getByRole("dialog", { name: "Move money from Emergency savings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^To / })).toHaveTextContent("Investment");
    fireEvent.change(amount(), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "Move money" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(actions.moveBetweenFundsAction).toHaveBeenCalledWith("e", "i", { amountPence: 5000, date: today, note: "" });
    expect(onDone).toHaveBeenCalledWith({ kind: "moved", undoId: "u-2", amountPence: 5000, from: "Emergency savings", to: "Investment" });
  });
});

describe("FA1 and FA2's header", () => {
  it("has no Cancel: the title alone, as drawn (the scrim, a swipe and Escape close it)", () => {
    render(<FundMoneySheet fund={{ id: "e", name: "Emergency savings", balancePence: 190000, targetPence: 500000 }} kind="contribution" today="2026-12-13" leftToSpendPence={235698} onClose={() => {}} onDone={() => {}} />);
    expect(within(screen.getByRole("dialog")).queryByRole("button", { name: "Cancel" })).toBeNull();
  });
});
