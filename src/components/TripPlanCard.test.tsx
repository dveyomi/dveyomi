import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { TripPlanCard } from "./TripPlanCard";

const JAPAN = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", name: "Japan", place: null, startDate: "2027-04-04", endDate: "2027-04-18",
  flag: "🇯🇵", budgetPence: 200000, fundId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", leftoverHandledAt: null,
};
const SAVINGS = { id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", name: "Savings fund" };
const actions = { addCost: vi.fn(async () => ({})), removeCost: vi.fn(async () => ({})), handleLeftover: vi.fn(async () => ({})) };

beforeEach(() => {
  router.refresh.mockReset();
  Object.values(actions).forEach((a) => a.mockClear());
});

describe("TripPlanCard", () => {
  it("before the trip: what's saved, what to set aside a month, and the plan", () => {
    render(
      <TripPlanCard trip={JAPAN} costs={[{ id: "f", name: "Flights", plannedPence: 60000, paidPence: null, booked: false }]}
        fundBalancePence={80000} funds={[SAVINGS]} spentPence={0} today="2026-12-13" {...actions} />,
    );
    const card = screen.getByRole("region", { name: "Trip budget" });
    expect(card).toHaveTextContent("Saved £800.00 of £2,000.00");
    expect(card).toHaveTextContent("Set aside £300.00 a month to have it all by 4 Apr");
    const plan = within(card).getByRole("list", { name: "Plan" });
    expect(within(plan).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["FlightsEstimate£600.00", "Spending money£1,400.00"]);
  });

  it("during the trip: spending money left and what that is a day", () => {
    render(
      <TripPlanCard trip={JAPAN} costs={[{ id: "f", name: "Flights", plannedPence: 60000, paidPence: 50000, booked: true }]}
        fundBalancePence={70000} funds={[SAVINGS]} spentPence={60000} today="2027-04-10" {...actions} />,
    );
    const card = screen.getByRole("region", { name: "Trip budget" });
    expect(card).toHaveTextContent(/Spending money left(On track)?£900.00/);
    expect(card).toHaveTextContent("£100.00 a day · 9 days left");
    expect(within(card).getByRole("list", { name: "Plan" })).toHaveTextContent("FlightsBooked£500.00");
  });

  it("during the trip: amber Spending fast from day 3 when the pace so far would use up the money (R30, H3-9)", () => {
    const flights = [{ id: "f", name: "Flights", plannedPence: 60000, paidPence: 50000, booked: true }];
    const { rerender } = render(
      <TripPlanCard trip={JAPAN} costs={flights} fundBalancePence={70000} funds={[SAVINGS]} spentPence={100000} today="2027-04-10" {...actions} />,
    );
    // Day 7 of 15, £1,000 of £1,500 spent: £142.86 a day would come to £2,142.86.
    const card = () => screen.getByRole("region", { name: "Trip budget" });
    expect(within(card()).getByText("Spending fast").closest(".text-warning-fg")).not.toBeNull();
    expect(within(card()).queryByText("On track")).toBeNull();
    // Day 2, the same spending: too early to say.
    rerender(<TripPlanCard trip={JAPAN} costs={flights} fundBalancePence={70000} funds={[SAVINGS]} spentPence={100000} today="2027-04-05" {...actions} />);
    expect(within(card()).queryByText("Spending fast")).toBeNull();
    // Used up stays red.
    rerender(<TripPlanCard trip={JAPAN} costs={flights} fundBalancePence={70000} funds={[SAVINGS]} spentPence={160000} today="2027-04-10" {...actions} />);
    expect(within(card()).getByText("Over budget")).toBeInTheDocument();
    expect(within(card()).queryByText("Spending fast")).toBeNull();
  });

  it("after the trip: moves what's left over to savings, pre-selected", async () => {
    render(
      <TripPlanCard trip={JAPAN} costs={[{ id: "f", name: "Flights", plannedPence: 50000, paidPence: 50000, booked: true }]}
        fundBalancePence={10000} funds={[SAVINGS]} spentPence={140000} today="2027-04-20" {...actions} />,
    );
    const card = screen.getByRole("region", { name: "Trip budget" });
    expect(card).toHaveTextContent("£100.00 left over");
    expect(screen.getByRole("combobox", { name: "Move it to" })).toHaveValue(SAVINGS.id);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Move £100.00" }));
    });
    expect(actions.handleLeftover).toHaveBeenCalledWith(JAPAN.id, { to: SAVINGS.id });
    expect(router.refresh).toHaveBeenCalled();
  });

  it("shows nothing for a trip without a budget", () => {
    const { container } = render(
      <TripPlanCard trip={{ ...JAPAN, budgetPence: null }} costs={[]} fundBalancePence={null} funds={[]} spentPence={0} today="2027-04-10" {...actions} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
