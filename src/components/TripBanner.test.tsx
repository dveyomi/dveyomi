import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TripBanner } from "./TripBanner";

const TRIP = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", flag: "🇹🇼" };

describe("TripBanner", () => {
  it("with a budget: day, spending money left and a day, and a link to the trip", () => {
    render(<TripBanner banner={{ trip: TRIP, dayIndex: 10, days: 43, spentPence: 31240, leftPence: 161760, perDayPence: 4825 }} />);
    const link = screen.getByRole("link", { name: /Taiwan/ });
    expect(link).toHaveAttribute("href", `/expenses/trips/${TRIP.id}`);
    expect(link).toHaveTextContent("🇹🇼Taiwan");
    expect(link).toHaveTextContent("Day 10 of 43 · £1,617.60 left · £48.25 a day");
  });

  it("without a budget: day and what's spent", () => {
    render(<TripBanner banner={{ trip: { ...TRIP, flag: null }, dayIndex: 2, days: 5, spentPence: 4000, leftPence: null, perDayPence: null }} />);
    expect(screen.getByRole("link", { name: /Taiwan/ })).toHaveTextContent("Day 2 of 5 · £40.00 spent");
  });
});
