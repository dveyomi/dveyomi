import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }) }));

import { StopScreen, TripStops } from "./TripStops";

const TRIP = { id: "t", name: "Thailand", flag: "🇹🇭", startDate: "2027-03-01", endDate: "2027-03-28" };
const STOPS = [
  { id: "a", place: "Bangkok", flag: "🇹🇭", startDate: "2027-03-01", endDate: "2027-03-06" },
  { id: "b", place: "Chiang Mai", flag: "🇹🇭", startDate: "2027-03-07", endDate: "2027-03-28" },
];
const TXNS = [
  { date: "2027-03-02", amountPence: 31200 },
  { date: "2027-03-08", amountPence: 9600 },
];

describe("TripStops (H3-16, H3-17)", () => {
  it("with no stops, offers to add one", () => {
    render(<TripStops trip={TRIP} stops={[]} txns={[]} today="2027-03-09" addStop={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Add a stop" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Stops" })).not.toBeInTheDocument();
  });

  it("lists each stop on a line with its dates, what was spent there and a day, the current one marked Now", () => {
    render(<TripStops trip={TRIP} stops={[...STOPS, { id: "c", place: "Pai", flag: "🇹🇭", startDate: "2027-03-29", endDate: "2027-03-30" }]} txns={TXNS} today="2027-03-09" addStop={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Stops" })).toBeInTheDocument();
    const rows = within(screen.getByRole("list", { name: "Stops" })).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Bangkok1–6 Mar · 6 days£312£52 a day");
    expect(rows[1]).toHaveTextContent("Chiang Mai7–28 Mar · day 3Now£96£32 a day");
    expect(rows[2]).toHaveTextContent("Pai29–30 Mar—");
    expect(within(rows[1]).getByRole("link", { name: /Chiang Mai/ })).toHaveAttribute("href", "/expenses/trips/t/stops/b");
    expect(screen.getByText("One budget and one daily figure for the whole trip. Stops just say where you were, so you can see each place's spending.")).toBeInTheDocument();
  });

  it("Add a stop: the place with its flag, the dates, what it changes, and Add stop", async () => {
    const addStop = vi.fn(async () => ({}));
    render(<TripStops trip={TRIP} stops={STOPS} txns={TXNS} today="2027-03-09" addStop={addStop} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a stop" }));
    const sheet = screen.getByRole("dialog", { name: "Add a stop" });
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Place" }), { target: { value: "Pai" } });
    expect(within(sheet).getByText("🇹🇭")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: /^Dates/ }));
    const dates = screen.getByRole("dialog", { name: "Dates" });
    fireEvent.click(within(dates).getByRole("button", { name: "Saturday 20 March" }));
    fireEvent.click(within(dates).getByRole("button", { name: "Sunday 28 March" }));
    fireEvent.click(within(dates).getByRole("button", { name: "Done" }));
    expect(within(sheet).getByRole("button", { name: "Dates 20–28 Mar" })).toBeInTheDocument();
    expect(sheet).toHaveTextContent("Chiang Mai now ends on 19 Mar. Dates outside the trip make the trip longer.");
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Add stop" })));
    expect(addStop).toHaveBeenCalledWith("t", { place: "Pai", flag: "🇹🇭", startDate: "2027-03-20", endDate: "2027-03-28" });
  });

  it("a side trip inside a stop would share its days: it says so and won't add it", () => {
    render(<TripStops trip={TRIP} stops={STOPS} txns={TXNS} today="2027-03-09" addStop={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a stop" }));
    const sheet = screen.getByRole("dialog", { name: "Add a stop" });
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Place" }), { target: { value: "Pai" } });
    fireEvent.click(within(sheet).getByRole("button", { name: /^Dates/ }));
    const dates = screen.getByRole("dialog", { name: "Dates" });
    fireEvent.click(within(dates).getByRole("button", { name: "Wednesday 10 March" }));
    fireEvent.click(within(dates).getByRole("button", { name: "Friday 12 March" }));
    fireEvent.click(within(dates).getByRole("button", { name: "Done" }));
    expect(sheet).toHaveTextContent("These dates overlap Chiang Mai. Pick other dates, or remove Chiang Mai first.");
    expect(sheet).not.toHaveTextContent("Chiang Mai now ends");
    expect(within(sheet).getByRole("button", { name: "Add stop" })).toBeDisabled();
  });
});

describe("StopScreen (H3-18)", () => {
  const txns = [
    { id: "1", name: "Hostel, 3 nights", date: "2027-03-08", amountPence: 3600, category: "Stay", paidWith: "card" as const },
    { id: "2", name: "Night bazaar", date: "2027-03-09", amountPence: 1400, category: "Eating out & Socialising", paidWith: "cash" as const },
    { id: "3", name: "Pad thai", date: "2027-03-02", amountPence: 900, category: "Eating out & Socialising", paidWith: "cash" as const },
  ];
  it("shows what was spent there, a day, the stop before, and its expenses; it can be removed", async () => {
    const removeStop = vi.fn(async () => ({}));
    render(<StopScreen trip={TRIP} stops={STOPS} stopId="b" txns={txns} today="2027-03-09" removeStop={removeStop} />);
    expect(screen.getByRole("heading", { name: "Chiang Mai" })).toBeInTheDocument();
    expect(screen.getByText("7–28 Mar · part of 🇹🇭 Thailand")).toBeInTheDocument();
    expect(screen.getByText("Spent here")).toBeInTheDocument();
    expect(screen.getByText("£50")).toBeInTheDocument();
    expect(screen.getByText("£17 a day · 3 days so far")).toBeInTheDocument();
    expect(screen.getByText("Bangkok was £2 a day")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Spent in Chiang Mai" });
    expect(within(list).getAllByRole("listitem").map((r) => r.textContent)).toEqual(["Hostel, 3 nightsStay · Card£36", "Night bazaarEating out & Socialising · Cash£14"]);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Remove stop" })));
    expect(removeStop).toHaveBeenCalledWith("b");
  });
});
