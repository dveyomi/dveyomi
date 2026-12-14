import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { TripStops } from "./TripStops";

const TRIP = { id: "t", name: "Thailand", startDate: "2027-03-01", endDate: "2027-03-28" };
const STOPS = [
  { id: "a", place: "Bangkok", flag: "🇹🇭", startDate: "2027-03-01", endDate: "2027-03-06" },
  { id: "b", place: "Chiang Mai", flag: "🇹🇭", startDate: "2027-03-07", endDate: "2027-03-28" },
];
const TXNS = [
  { date: "2027-03-02", amountPence: 31200 },
  { date: "2027-03-08", amountPence: 9600 },
];

describe("TripStops", () => {
  it("with no stops, offers to add one", () => {
    render(<TripStops trip={TRIP} stops={[]} txns={[]} today="2027-03-09" addStop={vi.fn()} removeStop={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Add a stop" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Stops" })).not.toBeInTheDocument();
  });

  it("lists each stop with what was spent there and marks the current one", () => {
    render(<TripStops trip={TRIP} stops={STOPS} txns={TXNS} today="2027-03-09" addStop={vi.fn()} removeStop={vi.fn()} />);
    const list = screen.getByRole("list", { name: "Stops" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Bangkok")).toBeInTheDocument();
    expect(within(rows[0]).getByText("£52.00 a day")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Now")).toBeInTheDocument();
    expect(within(rows[1]).getByText("£32.00 a day")).toBeInTheDocument();
  });

  it("adds a stop with its place and dates", async () => {
    const addStop = vi.fn(async () => ({}));
    render(<TripStops trip={TRIP} stops={STOPS} txns={TXNS} today="2027-03-09" addStop={addStop} removeStop={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a stop" }));
    fireEvent.change(screen.getByLabelText("Place"), { target: { value: "Pai" } });
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "2027-03-20" } });
    fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "2027-03-30" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add stop" }));
    });
    expect(addStop).toHaveBeenCalledWith("t", { place: "Pai", flag: "🇹🇭", startDate: "2027-03-20", endDate: "2027-03-30" });
  });

  it("opening a stop shows its figures and can remove it", async () => {
    const removeStop = vi.fn(async () => ({}));
    render(<TripStops trip={TRIP} stops={STOPS} txns={TXNS} today="2027-03-09" addStop={vi.fn()} removeStop={removeStop} />);
    fireEvent.click(screen.getByRole("button", { name: /Chiang Mai/ }));
    const sheet = screen.getByRole("dialog", { name: "Chiang Mai" });
    expect(within(sheet).getByText("Bangkok was £52.00 a day")).toBeInTheDocument();
    expect(within(sheet).getByText("3 days so far")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(sheet).getByRole("button", { name: "Remove stop" }));
    });
    expect(removeStop).toHaveBeenCalledWith("b");
  });
});
