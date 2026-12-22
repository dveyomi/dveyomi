import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/app/(app)/expenses/trips/actions", () => ({ createTripAction: vi.fn(), deleteTripAction: vi.fn(async () => ({})) }));
import { TripMenu } from "./TripEditor";
import { TripForm } from "./TripForm";

const TODAY = "2026-12-22";
const blank = { name: "", place: "", startDate: "", endDate: "" };
const show = (props: Partial<Parameters<typeof TripForm>[0]> = {}) => {
  const save = vi.fn(async () => undefined);
  render(<TripForm initial={blank} save={save} submitLabel="Create trip" today={TODAY} recentFlags={["🇹🇼", "🇵🇹"]} {...props} />);
  return save;
};
function pickDates(start: string, end: string) {
  fireEvent.click(screen.getByRole("button", { name: /^Dates/ }));
  const sheet = screen.getByRole("dialog", { name: "Trip dates" });
  for (let i = 0; i < 4 && !within(sheet).queryByRole("button", { name: start }); i++) fireEvent.click(within(sheet).getByRole("button", { name: "Next month" }));
  fireEvent.click(within(sheet).getByRole("button", { name: start }));
  fireEvent.click(within(sheet).getByRole("button", { name: end }));
  fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
}
function addCost(name: string, amount: string) {
  fireEvent.click(screen.getByRole("button", { name: "Add a cost" }));
  const sheet = screen.getByRole("dialog", { name: "Add a cost" });
  fireEvent.change(within(sheet).getByRole("textbox", { name: "Name" }), { target: { value: name } });
  fireEvent.change(within(sheet).getByRole("textbox", { name: "Amount" }), { target: { value: amount } });
  fireEvent.click(within(sheet).getByRole("button", { name: "Add cost" }));
}

describe("New trip (H1-3, H1-9)", () => {
  it("starts empty: the name with a plane, Dates to choose, Set a budget off, and Create trip waiting", () => {
    show();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("placeholder", "Japan, Lisbon…");
    expect(screen.getByText("The flag is picked from the name. Tap it to choose another.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dates Choose" })).toBeInTheDocument();
    expect(screen.getByText("Every expense on these dates is added to the trip. You can take any out.")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Set a budget" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("Optional. Plan it and save for it")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create trip" })).toBeDisabled();
  });

  it("with a name and dates (H1-8), Create trip sends them with the flag from the name", async () => {
    const save = show();
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Japan" } });
    pickDates("Sunday 4 April", "Sunday 18 April");
    expect(screen.getByRole("button", { name: "Dates 4–18 Apr 2027" })).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Create trip" })));
    expect(save).toHaveBeenCalledWith({ name: "Japan", place: "", startDate: "2027-04-04", endDate: "2027-04-18", flag: "🇯🇵", budgetPence: null });
  });

  it("the flag button opens Trip flag; picking Portugal shows it (H1-4, H1-5)", () => {
    show();
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Japan" } });
    fireEvent.click(screen.getByRole("button", { name: "Choose a flag" }));
    const sheet = screen.getByRole("dialog", { name: "Trip flag" });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Portugal" }));
    expect(screen.getByRole("button", { name: "Choose a flag" })).toHaveTextContent("🇵🇹");
  });

  it("shows a refusal from the server (an overlap) on the dates", async () => {
    const save = vi.fn(async () => ({ error: "These dates overlap your trip “Taiwan” (1–15 Dec 2026). Trips can't overlap.", field: "startDate" as const }));
    show({ initial: { name: "Japan", place: "", startDate: "2026-12-10", endDate: "2026-12-14" }, save });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Create trip" })));
    expect(screen.getByText(/overlap your trip “Taiwan”/)).toBeInTheDocument();
  });
});

describe("New trip with a budget (H1-10 – H1-13)", () => {
  const japan = { name: "Japan", place: "", startDate: "2027-04-04", endDate: "2027-04-18" };
  function withBudget() {
    const save = show({ initial: japan });
    fireEvent.click(screen.getByRole("switch", { name: "Set a budget" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Trip budget, all in" }), { target: { value: "2000" } });
    return save;
  }

  it("known costs first, then the spending money and a day, with how it's worked out", () => {
    withBudget();
    addCost("Flights", "600");
    const costs = screen.getByRole("list", { name: "Known costs" });
    expect(within(costs).getByText("Flights")).toBeInTheDocument();
    expect(within(costs).getByText("Estimate")).toBeInTheDocument();
    expect(screen.getByText("£1,400")).toBeInTheDocument();
    expect(screen.getByText("£93 a day")).toBeInTheDocument();
    expect(screen.getByText("£2,000 − £600 known costs, over 15 days. Updates as you type.")).toBeInTheDocument();
  });

  it("the cost sheet says what a cost does to the spending money (H1-11)", () => {
    withBudget();
    addCost("Flights", "600");
    fireEvent.click(screen.getByRole("button", { name: "Add a cost" }));
    const sheet = screen.getByRole("dialog", { name: "Add a cost" });
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Amount" }), { target: { value: "450" } });
    expect(sheet).toHaveTextContent("Spending money goes from £1,400 to £950, so about £63 a day.");
    expect(sheet).toHaveTextContent("Not booked yet? Use your best guess. When you book, put in the real price.");
  });

  it("tapping an estimate marks it booked at the real price; booking for less says where it went, and Undo puts it back (H1-12, H1-13)", async () => {
    const save = withBudget();
    addCost("Flights", "600");
    fireEvent.click(screen.getByRole("button", { name: /Flights £600, Estimate/ }));
    const sheet = screen.getByRole("dialog", { name: "Flights booked" });
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Real price" }), { target: { value: "500" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Mark as booked" }));
    const costs = screen.getByRole("list", { name: "Known costs" });
    expect(within(costs).getByText("£100 under your estimate")).toBeInTheDocument();
    expect(within(costs).getByText("Booked")).toBeInTheDocument();
    expect(screen.getByText("£1,500")).toBeInTheDocument();
    expect(screen.getByText("from flights, booked for less")).toBeInTheDocument();
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Flights cost £100 less, so £100 went to spending money.");
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    expect(screen.getByText("£1,400")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Create trip" })));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ budgetPence: 200000, costs: [{ name: "Flights", plannedPence: 60000, paidPence: null, booked: false }] }));
  });
});

describe("Edit trip (H4-10)", () => {
  const taiwan = { name: "Taiwan", place: "", startDate: "2026-12-04", endDate: "2027-01-15", flag: "🇹🇼", budgetPence: 323000 };
  const costs = [
    { id: "c1", name: "Flights", plannedPence: 70000, paidPence: 70000, booked: true, transactionId: null },
    { id: "c2", name: "Stay", plannedPence: 60000, paidPence: 60000, booked: true, transactionId: null },
  ];
  it("while away: the budget, its costs paid from the pot, and the spending money left a day", () => {
    show({
      initial: taiwan,
      submitLabel: "Save changes",
      today: "2026-12-13",
      saved: { tripId: "t", costs, spentPence: 31240, today: "2026-12-13", hasPot: true, addCost: vi.fn(), markBooked: vi.fn() },
    });
    expect(screen.getByText("On")).toBeInTheDocument();
    expect(screen.getByText("Saved in the trip's pot before you left")).toBeInTheDocument();
    expect(screen.getAllByText("Paid from the pot before you left")).toHaveLength(2);
    expect(screen.getByText("Spending money left")).toBeInTheDocument();
    expect(screen.getByText("£1,617.60")).toBeInTheDocument();
    expect(screen.getByText("£3,230 − £1,300 flights and stay − £312.40 spent so far, over the 34 days left. Updates as you type.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });
});

describe("Trip ⋯ (H4-6) and Delete (H4-7)", () => {
  const TRIP = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", place: null, startDate: "2026-12-04", endDate: "2027-01-15", flag: "🇹🇼",
    budgetPence: 323000, fundId: "f", leftoverHandledAt: null, budgetSetOn: null,
  };
  it("offers Edit name and dates, Change the budget, an expense from before, and Delete trip", () => {
    render(<TripMenu trip={TRIP} expenseCount={23} potPence={161760} />);
    fireEvent.click(screen.getByRole("button", { name: "Trip options" }));
    const sheet = screen.getByRole("dialog", { name: "Taiwan" });
    expect(within(sheet).getByRole("link", { name: "Edit name and dates" })).toHaveAttribute("href", `/expenses/trips/${TRIP.id}/edit`);
    expect(within(sheet).getByRole("link", { name: "Change the budget" })).toHaveAttribute("href", `/expenses/trips/${TRIP.id}/edit?budget=1`);
    expect(within(sheet).getByRole("link", { name: "Add an expense from before the trip" })).toHaveAttribute(
      "href",
      `/expenses/new?trip=${TRIP.id}&date=2026-12-03&returnTo=%2Fexpenses%2Ftrips%2F${TRIP.id}`,
    );
    expect(within(sheet).getByRole("button", { name: "Delete trip" })).toBeInTheDocument();
  });

  it("asks first: the expenses stay, just without the trip, and Keep it", () => {
    render(<TripMenu trip={TRIP} expenseCount={23} potPence={161760} />);
    fireEvent.click(screen.getByRole("button", { name: "Trip options" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete trip" }));
    const ask = screen.getByRole("alertdialog", { name: "Delete the Taiwan trip?" });
    expect(ask).toHaveTextContent("Your 23 expenses stay, just without the trip.");
    expect(within(ask).getByRole("button", { name: "Keep it" })).toBeInTheDocument();
    expect(within(ask).getByRole("button", { name: "Delete trip" })).toBeInTheDocument();
  });

  it("without a budget, it's Set a budget", () => {
    render(<TripMenu trip={{ ...TRIP, budgetPence: null, fundId: null }} expenseCount={0} potPence={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Trip options" }));
    expect(screen.getByRole("link", { name: "Set a budget" })).toBeInTheDocument();
  });
});
