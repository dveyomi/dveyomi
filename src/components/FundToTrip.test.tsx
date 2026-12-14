import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { FundToTrip } from "./FundToTrip";

const FUND = { id: "f", name: "Taiwan", balancePence: 193000 };
const TAIWAN = {
  id: "t", name: "Taiwan", flag: "🇹🇼", startDate: "2026-12-04", endDate: "2027-01-15",
  spent: { ids: ["a", "b"], totalPence: 31240 },
  before: [{ id: "x", name: "EVA Air flights", date: "2026-10-02", amountPence: 69000 }],
};

describe("FundToTrip", () => {
  it("shows the fund becoming the trip's money and moves the trip's spending by default", async () => {
    const convert = vi.fn(async () => undefined);
    render(<FundToTrip fund={FUND} trips={[TAIWAN]} convert={convert} />);
    expect(screen.getByText("Taiwan fund → 🇹🇼 Taiwan")).toBeInTheDocument();
    expect(screen.getByText("Becomes the money for 4 Dec – 15 Jan")).toBeInTheDocument();
    const spent = screen.getByRole("checkbox", { name: /Move into the trip's money/ });
    expect(spent).toBeChecked();
    expect(screen.getByText("2 expenses since 4 Dec · your budget gets this back")).toBeInTheDocument();
    // Paid before the trip: offered, not ticked.
    expect(screen.getByRole("checkbox", { name: /EVA Air flights/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: /EVA Air flights/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Turn into trip" }));
    });
    expect(convert).toHaveBeenCalledWith({ fundId: "f", tripId: "t", transactionIds: ["a", "b", "x"], alreadyPaid: [] });
  });

  it("can leave what's spent in the budget", async () => {
    const convert = vi.fn(async () => undefined);
    render(<FundToTrip fund={FUND} trips={[TAIWAN]} convert={convert} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Move into the trip's money/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Turn into trip" }));
    });
    expect(convert).toHaveBeenCalledWith(expect.objectContaining({ transactionIds: [] }));
  });

  it("without a trip to turn it into, asks to make one first", () => {
    render(<FundToTrip fund={FUND} trips={[]} convert={vi.fn()} />);
    expect(screen.getByRole("link", { name: "New trip" })).toHaveAttribute("href", "/expenses/trips/new");
    expect(screen.queryByRole("button", { name: "Turn into trip" })).not.toBeInTheDocument();
    expect(within(document.body).getByText(/Make the trip first/)).toBeInTheDocument();
  });
});
