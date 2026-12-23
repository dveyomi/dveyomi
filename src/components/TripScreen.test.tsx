import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FundView } from "@/lib/data/funds";
import type { Trip } from "@/lib/data/trips";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/app/(app)/budget/fundActions", () => ({ addToFundAction: vi.fn(async () => ({ id: "add-1" })), withdrawFromFundAction: vi.fn(), moveBetweenFundsAction: vi.fn(), undoAddToFundAction: vi.fn(), undoFundChangeAction: vi.fn() }));
import { TripScreen } from "./TripScreen";

const JAPAN: Trip = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Japan", place: null, startDate: "2027-04-04", endDate: "2027-04-18", flag: "🇯🇵",
  budgetPence: 200000, fundId: "ffffffff-ffff-4fff-8fff-ffffffffffff", leftoverHandledAt: null, budgetSetOn: "2026-12-01",
};
const FUND: FundView = { id: JAPAN.fundId!, name: "Japan", openingPence: 0, balancePence: 0, targetPence: 200000, targetDate: null, icon: null, colour: null, kind: "trip", tripId: JAPAN.id, progressPercent: 0, history: [] };
const base = {
  trip: JAPAN, today: "2027-04-10", subtitle: "4–18 Apr 2027 · day 7 of 15", initial: "summary" as const, menu: <button type="button">Trip options</button>,
  expenses: <p>Expenses body</p>, txns: [], costs: [{ id: "c1", name: "Flights", plannedPence: 50000, paidPence: 50000, booked: true, transactionId: null }],
  spentPence: 0, pot: { balancePence: 150000, openingPence: 0 }, cash: [], othersAveragePence: null, ending: { leftover: null, cash: [] }, funds: [], fund: FUND,
  addCost: vi.fn(async () => ({ id: "new-cost" })), removeCost: vi.fn(async () => ({})), moveLeftover: vi.fn(), undoLeftover: vi.fn(), undoCash: vi.fn(async () => ({})), undoTopUp: vi.fn(async () => ({})),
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
    await act(async () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add £100.00" })));
    expect(screen.getByText(/£100\.00 moved from this month's spending money to Japan/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
    expect(base.undoTopUp).toHaveBeenCalledWith("add-1");
  });
});

describe("a trip that has ended (H4-1 – H4-5b, H4-8)", () => {
  const TAIWAN: Trip = { ...JAPAN, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", name: "Taiwan", flag: "🇹🇼", startDate: "2026-12-04", endDate: "2027-01-15", budgetPence: 323000 };
  const COSTS = [
    { id: "c1", name: "Flights", plannedPence: 70000, paidPence: 69000, booked: true, transactionId: null },
    { id: "c2", name: "Stay", plannedPence: 60000, paidPence: 60000, booked: true, transactionId: null },
  ];
  const TXN = { id: "t1", name: "Night market", amountPence: 178180, date: "2026-12-31", categoryId: "k1", categoryName: "Eating out", categoryKind: "want", fundId: null, fundName: null, source: null, automatic: false, paidWith: "card", cash: null, tripOverride: false } as never;
  const TWD = { currency: "TWD", leftLocal: 124000, leftHomePence: 3035 };
  const moved = { leftover: { amountPence: 15820, fundName: "Emergency savings" }, cash: [] };
  const ended = {
    ...base, trip: { ...TAIWAN, leftoverHandledAt: "2027-01-16T10:00:00Z" }, today: "2027-01-16", subtitle: "43 days · finished", costs: COSTS, txns: [TXN],
    spentPence: 178180, pot: { balancePence: 0, openingPence: 0 }, ending: moved, funds: [{ id: "f1", name: "Emergency savings" }],
  };
  const before = (a: HTMLElement, b: HTMLElement) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it("once the leftover is answered, You spent says what it went on, and Plan vs spent comes straight after (H4-3, H4-5b)", () => {
    render(<TripScreen {...ended} />);
    expect(screen.getByText("£3,071.80")).toBeInTheDocument();
    expect(screen.getByText("Flights £690 · Stay £600 · Spending £1,781.80")).toBeInTheDocument();
    expect(screen.queryByText(/£71\.44 a day/)).toBeNull();
    const vs = screen.getByRole("heading", { name: "Plan vs spent" });
    expect(before(vs, screen.getByRole("heading", { name: "How you paid" }))).toBe(true);
    expect(before(screen.getByText("You spent"), vs)).toBe(true);
  });

  it("while it asks where the rest goes, Plan vs spent stays last (H4-2)", () => {
    render(<TripScreen {...ended} trip={TAIWAN} pot={{ balancePence: 15820, openingPence: 0 }} ending={{ leftover: null, cash: [] }} />);
    expect(screen.getByRole("heading", { name: "Where should the rest go?" })).toBeInTheDocument();
    expect(before(screen.getByRole("heading", { name: "How you paid" }), screen.getByRole("heading", { name: "Plan vs spent" }))).toBe(true);
  });

  it("asks about the cash in each currency, one card each, under the leftover question (H4-2, H4-8)", () => {
    render(<TripScreen {...ended} trip={TAIWAN} pot={{ balancePence: 15820, openingPence: 0 }} ending={{ leftover: null, cash: [] }} cash={[{ currency: "VND", leftLocal: 20000000, leftHomePence: 6000 }, TWD]} />);
    const decides = screen.getAllByRole("link", { name: "Decide" });
    expect(decides.map((d) => d.getAttribute("href"))).toEqual([`/expenses/trips/${TAIWAN.id}/cash?currency=VND`, `/expenses/trips/${TAIWAN.id}/cash?currency=TWD`]);
    expect(screen.getByText("£30.35 cash still in your pocket")).toBeInTheDocument();
    expect(screen.getByText("£60.00 cash still in your pocket")).toBeInTheDocument();
  });

  it("over the budget, it still asks about the cash, and says what happened to it once answered (H4-4)", () => {
    const over = { ...ended, trip: TAIWAN, spentPence: 202640, ending: { leftover: null, cash: [] } };
    const { rerender } = render(<TripScreen {...over} cash={[TWD]} />);
    expect(screen.getByText("Over the budget by")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Decide" })).toHaveAttribute("href", `/expenses/trips/${TAIWAN.id}/cash?currency=TWD`);
    rerender(<TripScreen {...over} cash={[]} ending={{ leftover: null, cash: [{ answer: "kept", currency: "TWD", localAmount: 124000, homePence: 3035 }] }} />);
    expect(screen.getByText("£30.35 cash left over")).toBeInTheDocument();
    expect(screen.getByText("Kept for your next trip")).toBeInTheDocument();
  });

  it("with no budget, it still asks about the cash (H4-1)", () => {
    render(<TripScreen {...ended} trip={{ ...TAIWAN, budgetPence: null, fundId: null }} costs={[]} pot={null} fund={null} ending={{ leftover: null, cash: [] }} cash={[TWD]} />);
    expect(screen.getByText("You spent")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Decide" })).toBeInTheDocument();
  });

  it("with an empty pot and the leftover never answered, it still asks about the cash", () => {
    render(<TripScreen {...ended} trip={TAIWAN} spentPence={194000} pot={{ balancePence: 0, openingPence: 0 }} ending={{ leftover: null, cash: [] }} cash={[TWD]} />);
    expect(screen.getByRole("link", { name: "Decide" })).toBeInTheDocument();
  });

  it("back from H4-8: the green line and the toast, whose Undo puts that currency's cash back; the address forgets it (H4-3c)", async () => {
    window.history.replaceState(null, "", "/expenses/trips/x?cash=TWD");
    const kept = { ...moved, cash: [{ answer: "kept" as const, currency: "TWD", localAmount: 124000, homePence: 3035 }] };
    render(<TripScreen {...ended} ending={kept} answeredCash="TWD" />);
    expect(window.location.search).toBe("");
    expect(screen.getByText("£158.20 left over, moved to Emergency savings")).toBeInTheDocument();
    expect(screen.getAllByText("£30.35 cash kept for your next trip")).toHaveLength(2);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
    expect(base.undoCash).toHaveBeenCalledWith(TAIWAN.id, "TWD");
  });
});

describe("back from Paid before the trip (H4-15, R139)", () => {
  it("shows “2 expenses added to Japan” once, and Undo takes them off the trip", async () => {
    const undoPaidBefore = vi.fn(async () => ({}));
    window.sessionStorage.setItem("pocket:paid-before-toast", JSON.stringify({ tripId: JAPAN.id, ids: ["a", "b"], count: 2, at: Date.now() }));
    render(<TripScreen {...base} undoPaidBefore={undoPaidBefore} />);
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("2 expenses added to Japan");
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(undoPaidBefore).toHaveBeenCalledWith(JAPAN.id, ["a", "b"]);
    expect(window.sessionStorage.getItem("pocket:paid-before-toast")).toBeNull();
  });

  it("a toast kept for another trip isn't shown here", () => {
    window.sessionStorage.setItem("pocket:paid-before-toast", JSON.stringify({ tripId: "other", ids: ["a"], count: 1, at: Date.now() }));
    render(<TripScreen {...base} undoPaidBefore={vi.fn()} />);
    expect(screen.queryByText(/added to Japan/)).toBeNull();
  });
});
