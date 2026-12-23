import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TripBanner } from "./TripBanner";

const TRIP = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", flag: "🇹🇼" };

describe("TripBanner (H3-1, H3-2)", () => {
  it("with a budget: the flag, Taiwan · day 10 of 43, what's left and a day, and Open to the trip", () => {
    render(<TripBanner banner={{ trip: TRIP, dayIndex: 10, days: 43, spentPence: 31240, leftPence: 161760, perDayPence: 4757 }} />);
    expect(screen.getByText("Taiwan · day 10 of 43")).toBeInTheDocument();
    expect(screen.getByText("£1,617.60 left · £47.57 a day")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("href", `/expenses/trips/${TRIP.id}`);
    // H3-1 draws a chevron after Open (the board wins over R69 here; see decisions).
    expect(screen.getByRole("link", { name: "Open" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByText("🇹🇼")).toBeInTheDocument();
  });

  it("without a budget: what's spent", () => {
    render(<TripBanner banner={{ trip: { ...TRIP, flag: null }, dayIndex: 2, days: 5, spentPence: 4000, leftPence: null, perDayPence: null }} />);
    expect(screen.getByText("Taiwan · day 2 of 5")).toBeInTheDocument();
    expect(screen.getByText("£40.00 spent")).toBeInTheDocument();
  });

  it("over: how far over", () => {
    render(<TripBanner banner={{ trip: TRIP, dayIndex: 30, days: 43, spentPence: 201640, leftPence: -8640, perDayPence: 0 }} />);
    expect(screen.getByText("£86.40 over")).toBeInTheDocument();
  });
});
