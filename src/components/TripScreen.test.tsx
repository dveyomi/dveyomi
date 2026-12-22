import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FundView } from "@/lib/data/funds";
import type { Trip } from "@/lib/data/trips";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/app/(app)/budget/fundActions", () => ({ addToFundAction: vi.fn(async () => ({ id: "add-1" })), withdrawFromFundAction: vi.fn(), moveBetweenFundsAction: vi.fn() }));
import { TripScreen } from "./TripScreen";

const JAPAN: Trip = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Japan", place: null, startDate: "2027-04-04", endDate: "2027-04-18", flag: "🇯🇵",
  budgetPence: 200000, fundId: "ffffffff-ffff-4fff-8fff-ffffffffffff", leftoverHandledAt: null, budgetSetOn: "2026-12-01",
};
const FUND: FundView = { id: JAPAN.fundId!, name: "Japan", openingPence: 0, balancePence: 0, targetPence: 200000, targetDate: null, icon: null, colour: null, kind: "trip", tripId: JAPAN.id, progressPercent: 0, history: [] };
const base = {
  trip: JAPAN, today: "2027-04-10", subtitle: "4–18 Apr 2027 · day 7 of 15", initial: "summary" as const, menu: <button type="button">Trip options</button>,
  expenses: <p>Expenses body</p>, txns: [], costs: [{ id: "c1", name: "Flights", plannedPence: 50000, paidPence: 50000, booked: true, transactionId: null }],
  spentPence: 0, pot: { balancePence: 150000, openingPence: 0 }, cash: null, othersAveragePence: null, ending: { leftover: null, cash: null }, funds: [], fund: FUND,
  addCost: vi.fn(async () => ({ id: "new-cost" })), removeCost: vi.fn(async () => ({})), moveLeftover: vi.fn(), undoLeftover: vi.fn(), undoCash: vi.fn(), undoTopUp: vi.fn(async () => ({})),
};

describe("one trip's screen", () => {
  it("has Back to Trips, the flag and name, the date line, and ⋯", () => {
    render(<TripScreen {...base} />);
    expect(screen.getByRole("heading", { name: "🇯🇵 Japan" })).toBeInTheDocument();
    expect(screen.getByText("4–18 Apr 2027 · day 7 of 15")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/expenses/trips");
    expect(screen.getByRole("button", { name: "Trip options" })).toBeInTheDocument();
  });

  it("switches between Summary and Expenses and keeps the view in the address", () => {
    render(<TripScreen {...base} />);
    fireEvent.click(screen.getByRole("radio", { name: "Expenses" }));
    expect(screen.getByText("Expenses body")).toBeInTheDocument();
    expect(window.location.search).toBe("?view=expenses");
    fireEvent.click(screen.getByRole("radio", { name: "Summary" }));
    expect(window.location.search).toBe("");
  });

  it("Add a cost while away shows what it does to a day; saving says the plans changed, and Undo removes it (H3-7, H3-8)", async () => {
    render(<TripScreen {...base} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Add a cost" })[0]);
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Kyoto ryokan" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Amount" }), { target: { value: "180" } });
    expect(screen.getByRole("dialog")).toHaveTextContent("Spending money left goes from £1,500 to £1,320. Was £166.66 a day, now £146.66 a day for the 9 days left.");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add cost" })));
    expect(base.addCost).toHaveBeenCalledWith(JAPAN.id, expect.objectContaining({ name: "Kyoto ryokan", plannedPence: 18000 }));
    expect(screen.getByText("Your plans changed.")).toBeInTheDocument();
    expect(screen.getByText(/Kyoto ryokan £180 added\. Was £166\.66 a day, now £146\.66 a day\./)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
    expect(base.removeCost).toHaveBeenCalledWith("new-cost");
    expect(screen.queryByText("Your plans changed.")).not.toBeInTheDocument();
  });

  it("over the budget, Add money opens the fund's Add money sheet (FA1), and its toast has Undo (R132)", async () => {
    render(<TripScreen {...base} spentPence={160000} pot={{ balancePence: -10000, openingPence: 0 }} />);
    fireEvent.click(screen.getByRole("button", { name: "Add money" }));
    expect(screen.getByRole("dialog", { name: "Add money to Japan" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "100" } });
    await act(async () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add money" })));
    expect(screen.getByText(/£100\.00 moved from this month's spending money to Japan/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
    expect(base.undoTopUp).toHaveBeenCalledWith("add-1");
  });
});
