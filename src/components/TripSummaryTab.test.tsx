import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Trip, TripCostView, TripTxn } from "@/lib/data/trips";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
import { TripSummaryTab } from "./TripSummaryTab";

const TAIWAN: Trip = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", place: null, startDate: "2026-12-04", endDate: "2027-01-15", flag: "🇹🇼",
  budgetPence: 323000, fundId: "ffffffff-ffff-4fff-8fff-ffffffffffff", leftoverHandledAt: null, budgetSetOn: "2026-10-01",
};
const JAPAN: Trip = { ...TAIWAN, id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Japan", flag: "🇯🇵", startDate: "2027-04-04", endDate: "2027-04-18", budgetPence: 200000, budgetSetOn: "2026-12-13" };
const LISBON: Trip = { ...JAPAN, name: "Lisbon", flag: "🇵🇹", startDate: "2027-05-20", endDate: "2027-05-23", budgetPence: null, fundId: null, budgetSetOn: null };
const cost = (id: string, name: string, planned: number, paid: number | null, booked: boolean, transactionId: string | null = null): TripCostView => ({ id, name, plannedPence: planned, paidPence: paid, booked, transactionId });
const FLIGHTS = cost("c1", "Flights", 70000, 70000, true);
const STAY = cost("c2", "Stay", 60000, 60000, true);

function txn(id: string, amountPence: number, date: string, cash = false): TripTxn {
  return {
    id, name: "Spend", amountPence, date, categoryId: "food", categoryName: "Food", categoryKind: "need", fundId: null, fundName: null, automatic: true,
    paidWith: cash ? "cash" : "card", cash: cash ? { currency: "TWD", amount: 20000 } : null, tripOverride: false, source: { kind: "budget" },
  };
}
// £312.40 over the first 10 days, £23.17 of it today (13 Dec).
const TEN_DAYS = [txn("t1", 2317, "2026-12-13"), txn("t2", 27000, "2026-12-08"), txn("t3", 1923, "2026-12-05", true)];

const base = { txns: TEN_DAYS, costs: [FLIGHTS, STAY], spentPence: 31240, pot: { balancePence: 161760, openingPence: 160000 }, cash: [{ currency: "TWD", leftLocal: 421500, leftHomePence: 10318 }], othersAveragePence: 9200, onAddCost: vi.fn() };
const show = (props: Partial<Parameters<typeof TripSummaryTab>[0]> = {}) => render(<TripSummaryTab trip={TAIWAN} today="2026-12-13" {...base} {...props} />);

describe("away, with a budget (H3-5)", () => {
  it("the spending money left, on track, what's spent of it, and a day with Add a cost", () => {
    show();
    expect(screen.getByText("Spending money left")).toBeInTheDocument();
    expect(screen.getByText("£1,617.60")).toBeInTheDocument();
    expect(screen.getByText("On track")).toBeInTheDocument();
    expect(screen.getByText("£312.40 spent of £1,930")).toBeInTheDocument();
    // £1,617.60 over the 34 days left, rounded down so it never says more than is left.
    expect(screen.getByText("£47.57 a day", { selector: "b" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add a cost" }).length).toBeGreaterThan(0);
  });

  it("the trip's money for card payments and the cash, with Take out cash", () => {
    show();
    expect(screen.getByText("Trip money")).toBeInTheDocument();
    expect(screen.getByText("for card payments")).toBeInTheDocument();
    expect(screen.getByText("NT$4,215 left")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Take out cash" })).toHaveAttribute("href", `/expenses/cash/new?trip=${TAIWAN.id}`);
  });

  it("the plan all in: each cost booked and paid, then the spending money with what's spent and a day", () => {
    show();
    const plan = screen.getByRole("region", { name: "Plan" });
    expect(plan).toHaveTextContent("£3,230 all in");
    expect(within(plan).getByText("Flights")).toBeInTheDocument();
    expect(within(plan).getAllByText("✓ Paid")).toHaveLength(2);
    expect(within(plan).getByText("£312.40 spent so far")).toBeInTheDocument();
    expect(within(plan).getByText("£1,930")).toBeInTheDocument();
  });
});

describe("running low (H3-9) and over (H3-10)", () => {
  it("spending fast: amber, the share spent, and when it runs out at this pace", () => {
    show({ today: "2027-01-02", spentPence: 179000, txns: [txn("t1", 179000, "2026-12-20")] });
    expect(screen.getByText("Spending fast")).toBeInTheDocument();
    expect(screen.getByText("£1,790 spent of £1,930 · 93%")).toBeInTheDocument();
    expect(screen.getByText(/At your usual pace you'll run out around/)).toBeInTheDocument();
  });

  it("over: how far over, the red tip with no icon, and Top up the trip with Add money (FA1)", () => {
    const onTopUp = vi.fn();
    show({ today: "2027-01-10", spentPence: 201640, txns: [txn("t1", 201640, "2026-12-20")], onTopUp });
    expect(screen.getByText("Over the budget by")).toBeInTheDocument();
    expect(screen.getByText("£86.40")).toBeInTheDocument();
    const tip = screen.getByText("The trip's money has run out. New trip spending now counts in your monthly budget.");
    expect(tip.closest("div")!.querySelector("svg")).toBeNull();
    screen.getByRole("button", { name: "Add money" }).click();
    expect(onTopUp).toHaveBeenCalled();
    expect(screen.queryByText("Trip money")).not.toBeInTheDocument();
  });

  it("day 1, nothing spent: the empty card with Add expense and Take out cash (H3-19)", () => {
    show({ today: "2026-12-04", spentPence: 0, txns: [] });
    expect(screen.getByText("£0 spent of £1,930")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nothing spent on this trip yet" })).toBeInTheDocument();
    expect(screen.getByText("Card and cash spending from 4 Dec to 15 Jan is added here for you.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add expense" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Take out cash" })).toBeInTheDocument();
  });
});

describe("away, no budget (H3-5n)", () => {
  it("spent so far, a day and today, the other trips, and Set a budget; each day and how you paid", () => {
    show({ trip: { ...TAIWAN, budgetPence: null, fundId: null }, costs: [], pot: null });
    expect(screen.getByText("Spent so far")).toBeInTheDocument();
    expect(screen.getByText("£31.24 a day · today £23.17")).toBeInTheDocument();
    expect(screen.getByText("Your other trips: £92 a day")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set a budget" })).toHaveAttribute("href", `/expenses/trips/${TAIWAN.id}/edit?budget=1`);
    expect(screen.getByRole("region", { name: "Each day" })).toHaveTextContent("£31.24 a day on average");
    const paid = screen.getByRole("region", { name: "How you paid" });
    expect(paid).toHaveTextContent("Card 94% · Cash 6%");
    expect(paid).toHaveTextContent("Cash £19.23");
    expect(paid).not.toHaveTextContent("NT$4,215");
  });

  it("one Cash row under the top card: the pounds, what's left in cash and a Take out cash button (H3-5n, R140)", () => {
    show({ trip: { ...TAIWAN, budgetPence: null, fundId: null }, costs: [], pot: null });
    const take = screen.getByRole("link", { name: "Take out cash" });
    expect(take).toHaveAttribute("href", `/expenses/cash/new?trip=${TAIWAN.id}`);
    expect(take).toHaveClass("bg-accent-tint", "rounded-pill");
    const card = take.closest("[data-balance-card]")!;
    expect(card).toHaveTextContent("£103.18");
    expect(card).toHaveTextContent("NT$4,215 cash left");
    expect(document.querySelector("[data-mini-card]")).toBeNull();
  });

  it("How you paid no longer repeats the cash left on a trip with no budget (R140)", () => {
    show({ trip: { ...TAIWAN, budgetPence: null, fundId: null }, costs: [], pot: null });
    expect(screen.getAllByText(/NT\$4,215/)).toHaveLength(1);
  });

  it("with no cash yet, the Cash card still offers Take out cash", () => {
    show({ trip: { ...TAIWAN, budgetPence: null, fundId: null }, costs: [], pot: null, cash: [] });
    expect(screen.getByRole("link", { name: "Take out cash" })).toBeInTheDocument();
  });
});

describe("coming up (H2-1, H2-2, H2-3, FX3)", () => {
  it("no budget: spent so far, Paid for flights already? Add a cost, and Want to save for it?", () => {
    show({ trip: LISBON, today: "2026-12-13", txns: [], spentPence: 0, costs: [], pot: null, cash: [] });
    expect(screen.getByText("Expenses from 20 May are added for you")).toBeInTheDocument();
    expect(screen.getByText("Paid for flights already?")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Want to save for it?" })).toBeInTheDocument();
    expect(screen.getByText("Set a budget and the app tells you how much to set aside each month.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set a budget" })).toHaveAttribute("href", `/expenses/trips/${LISBON.id}/edit?budget=1`);
  });

  it("on track: saved for this trip, the share, and Set aside £300 a month to have it all by 4 Apr (opens C10b with the trip)", () => {
    show({ trip: JAPAN, today: "2026-12-13", txns: [], spentPence: 0, costs: [cost("c1", "Flights", 60000, 50000, true)], pot: { balancePence: 80000, openingPence: 80000 }, cash: [] });
    expect(screen.getByText("Saved for this trip")).toBeInTheDocument();
    expect(screen.getByText("On track")).toBeInTheDocument();
    expect(screen.getByText("£800 of £2,000 · 40%")).toBeInTheDocument();
    expect(screen.getByText("£300 a month", { selector: "b" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set aside" })).toHaveAttribute("href", `/expenses/new?entry=saving&fund=${JAPAN.fundId}&returnTo=/expenses/trips/${JAPAN.id}`);
    const plan = screen.getByRole("region", { name: "Plan" });
    expect(plan).toHaveTextContent("£2,000");
    expect(plan).toHaveTextContent("£1,500");
    expect(plan).toHaveTextContent("15 days");
    expect(plan).toHaveTextContent("£100 a day");
  });

  it("behind: amber, £900 to go in 2 months · £450 a month, and the lower-the-budget note", () => {
    show({ trip: JAPAN, today: "2027-02-23", txns: [], spentPence: 0, costs: [cost("c1", "Flights", 60000, 50000, true)], pot: { balancePence: 110000, openingPence: 80000 }, cash: [] });
    expect(screen.getByText("Behind")).toBeInTheDocument();
    expect(screen.getByText("£900 to go", { selector: "b" })).toBeInTheDocument();
    expect(screen.getByText(/in 2 months · £450 a month/)).toBeInTheDocument();
    expect(screen.getByText("Or lower the budget. Anything not saved by 4 Apr comes from your monthly budget during the trip.")).toBeInTheDocument();
  });

  it("a booked cost paid by an expense says ✓ Paid · in Expenses and opens it (FX3, R134)", () => {
    show({ trip: JAPAN, today: "2026-12-13", txns: [], spentPence: 0, costs: [cost("c1", "Flights", 60000, 50000, true, "tttttttt-tttt-4ttt-8ttt-tttttttttttt")], pot: { balancePence: 80000, openingPence: 80000 }, cash: [] });
    expect(screen.getByRole("link", { name: "✓ Paid · in Expenses" })).toHaveAttribute("href", "/expenses/tttttttt-tttt-4ttt-8ttt-tttttttttttt/edit");
  });
});

describe("ended (H4-1, H4-4)", () => {
  const ENDED = "2027-01-16";
  it("no budget: you spent all in, the costs and spending, and against the other trips", () => {
    show({ trip: { ...TAIWAN, budgetPence: null, fundId: null }, today: ENDED, costs: [cost("c1", "Flights", 70000, 69000, true), STAY], spentPence: 178180, txns: [txn("t1", 178180, "2026-12-31")], pot: null, othersAveragePence: 9200 });
    expect(screen.getByText("You spent")).toBeInTheDocument();
    expect(screen.getByText("£3,071.80")).toBeInTheDocument();
    expect(screen.getByText("Flights £690 · Stay £600 · Spending £1,781.80")).toBeInTheDocument();
    // A day is the spending, without the costs (£1,781.80 over 43 days is £41.44), as the other trips' £92 is.
    expect(screen.getByText("£51 a day less")).toBeInTheDocument();
  });

  it("over: over the budget by, the share, and nothing to move; then Plan vs spent", () => {
    show({ today: ENDED, costs: [cost("c1", "Flights", 70000, 69000, true), STAY], spentPence: 202640, txns: [txn("t1", 202640, "2026-12-31")] });
    expect(screen.getByText("Over the budget by")).toBeInTheDocument();
    expect(screen.getByText("£86.40")).toBeInTheDocument();
    expect(screen.getByText("£3,316.40 spent of £3,230 · 103%")).toBeInTheDocument();
    expect(screen.getByText("The extra came from your monthly budget, so there's nothing to move.")).toBeInTheDocument();
    const vs = screen.getByRole("region", { name: "Plan vs spent" });
    expect(vs).toHaveTextContent("Planned £700");
    expect(vs).toHaveTextContent("£10 under");
    expect(vs).toHaveTextContent("On plan");
    expect(vs).toHaveTextContent("£96.40 over");
  });

  it("with money left, the leftover card takes the top (H4-2)", () => {
    show({ today: ENDED, spentPence: 178180, txns: [txn("t1", 178180, "2026-12-31")], ending: <p>Leftover question</p> });
    expect(screen.getByText("Leftover question")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Plan vs spent" })).toHaveTextContent("£148.20 under");
  });
});

describe("paid before a trip with no budget (H4-15, R139)", () => {
  const NO_BUDGET = { ...TAIWAN, budgetPence: null, fundId: null };
  const before = [
    { ...txn("p1", 68900, "2026-11-26"), name: "EVA Air", note: "London–Taipei", categoryName: "Transport", tripOverride: true },
    { ...txn("p2", 41200, "2026-11-26"), name: "Booking.com", note: "Taipei hostel", categoryName: "Holidays", tripOverride: true },
  ];

  it("Spent so far stays the trip's own; a line under it adds what was paid before and the total", () => {
    show({ trip: NO_BUDGET, costs: [], pot: null, paidBefore: before });
    expect(screen.getByText("+ £1,101.00 paid before · £1,413.40 all in")).toBeInTheDocument();
  });

  it("a Paid before the trip card: its total, each expense with its note and a link to Expenses, and Add another", () => {
    show({ trip: NO_BUDGET, costs: [], pot: null, paidBefore: before });
    const card = screen.getByRole("heading", { name: "Paid before the trip" }).closest("section")!;
    expect(card).toHaveTextContent("£1,101.00");
    expect(within(card).getByText("EVA Air").closest("li")).toHaveTextContent("London–Taipei");
    expect(within(card).getByText("EVA Air").closest("li")).toHaveTextContent("£689.00");
    expect(within(card).getAllByRole("link", { name: "✓ Paid · in Expenses" })[0]).toHaveAttribute("href", `/expenses/trips/${TAIWAN.id}?view=expenses`);
    expect(within(card).getByRole("link", { name: "Add another from before the trip" })).toHaveAttribute("href", `/expenses/trips/${TAIWAN.id}/before`);
  });

  it("nothing paid before: no line and no card", () => {
    show({ trip: NO_BUDGET, costs: [], pot: null, paidBefore: [] });
    expect(screen.queryByText(/paid before ·/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Paid before the trip" })).toBeNull();
  });
});
