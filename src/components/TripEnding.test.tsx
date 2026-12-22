import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
import { TripEnding } from "./TripEnding";

const TRIP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FUNDS = [
  { id: "f1", name: "Emergency savings" },
  { id: "f2", name: "Japan" },
];
const props = {
  tripId: TRIP, spentPence: 307180, days: 43, planPence: 323000, potPence: 15820, asking: true,
  ending: { leftover: null, cash: null }, cash: { currency: "TWD", leftLocal: 124000, leftHomePence: 3035 }, funds: FUNDS,
  move: vi.fn(async () => ({})), undo: vi.fn(async () => ({})), cashHref: `/expenses/trips/${TRIP}/cash`,
};

describe("money left after a trip (H4-2)", () => {
  it("asks where the rest should go, Emergency savings suggested and picked, with Move £158.20 and Decide later", () => {
    render(<TripEnding {...props} />);
    expect(screen.getByText("Left over")).toBeInTheDocument();
    expect(screen.getByText("£158.20")).toBeInTheDocument();
    expect(screen.getByText("You spent £3,071.80 of your £3,230 plan")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Where should the rest go?" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Emergency savings/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: /Emergency savings/ })).toHaveTextContent("Suggested");
    expect(screen.getByRole("radio", { name: "Another trip or fund" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Back into this month's budget" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move £158.20" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Decide later" }));
    expect(router.push).toHaveBeenCalledWith("/expenses/trips");
  });

  it("the cash card says what's still in your pocket and Decide opens H4-8, with no icon after it", () => {
    render(<TripEnding {...props} />);
    expect(screen.getByText("£30.35 cash still in your pocket")).toBeInTheDocument();
    expect(screen.getByText("NT$1,240 left over")).toBeInTheDocument();
    const decide = screen.getByRole("link", { name: "Decide" });
    expect(decide).toHaveAttribute("href", `/expenses/trips/${TRIP}/cash`);
    expect(decide.querySelector("svg")).toBeNull();
  });

  it("Move sends it to the picked fund; back into the budget sends no fund", async () => {
    render(<TripEnding {...props} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £158.20" })));
    expect(props.move).toHaveBeenCalledWith(TRIP, "f1");
    fireEvent.click(screen.getByRole("radio", { name: "Back into this month's budget" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £158.20" })));
    expect(props.move).toHaveBeenLastCalledWith(TRIP, null);
  });
});

describe("after moving it (H4-3, H4-3c) and coming back later (H4-5b)", () => {
  const moved = { leftover: { amountPence: 15820, fundName: "Emergency savings" }, cash: null };
  it("right after: the green line and the toast with Undo, which puts the money back", async () => {
    const { rerender } = render(<TripEnding {...props} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £158.20" })));
    rerender(<TripEnding {...props} asking={false} ending={moved} />);
    expect(screen.getByText("£158.20 left over, moved to Emergency savings")).toBeInTheDocument();
    expect(screen.getByText("£158.20 moved to Emergency savings")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
    expect(props.undo).toHaveBeenCalledWith(TRIP);
  });

  it("once answered, You spent says what it went on: Flights £690 · Stay £600 · Spending £1,781.80 (H4-3, H4-5b)", () => {
    const costs = [
      { id: "c1", name: "Flights", plannedPence: 70000, paidPence: 69000, booked: true, transactionId: null },
      { id: "c2", name: "Stay", plannedPence: 60000, paidPence: 60000, booked: true, transactionId: null },
    ];
    render(<TripEnding {...props} asking={false} ending={moved} costs={costs} />);
    expect(screen.getByText("Flights £690 · Stay £600 · Spending £1,781.80")).toBeInTheDocument();
  });

  it("with the cash answered too: two green lines, the second £30.35 cash kept for your next trip (H4-3c)", () => {
    render(<TripEnding {...props} asking={false} ending={{ ...moved, cash: { answer: "kept", currency: "TWD", localAmount: 124000, homePence: 3035 } }} justAnsweredCash undoCash={vi.fn(async () => ({}))} />);
    expect(screen.getByText("£158.20 left over, moved to Emergency savings")).toBeInTheDocument();
    expect(screen.getAllByText("£30.35 cash kept for your next trip").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  });

  it("later: both quiet rows, with no Change link (H4-5b)", () => {
    render(<TripEnding {...props} asking={false} ending={{ ...moved, cash: { answer: "kept", currency: "TWD", localAmount: 124000, homePence: 3035 } }} />);
    expect(screen.getByText("£158.20 left over")).toBeInTheDocument();
    expect(screen.getByText("Moved to Emergency savings")).toBeInTheDocument();
    expect(screen.getByText("£30.35 cash left over")).toBeInTheDocument();
    expect(screen.getByText("Kept for your next trip")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Change/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
