import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TripDayChart } from "./TripDayChart";

const days = (start: string, n: number, pence: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1, Number(start.slice(8, 10)) + i));
    return { date: d.toISOString().slice(0, 10), pence: pence(i) };
  });

describe("TripDayChart", () => {
  it("draws a bar a day for a trip of up to 6 weeks, and names the biggest day", () => {
    render(<TripDayChart start="2026-08-10" end="2026-08-14" days={days("2026-08-10", 5, (i) => (i === 0 ? 12840 : 5000))} />);
    expect(screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]")).toHaveLength(5);
    expect(screen.getByText("Biggest day: Mon 10 Aug, £128.40")).toBeInTheDocument();
  });

  it("draws a bar a week for a trip of up to 4 months", () => {
    render(<TripDayChart start="2027-02-05" end="2027-05-05" days={days("2027-02-05", 90, () => 1000)} />);
    const chart = screen.getByRole("img", { name: /Each week/ });
    expect(chart.querySelectorAll("[data-bar]").length).toBe(14);
    expect(screen.getByText(/Biggest week:/)).toBeInTheDocument();
  });

  it("says so when nothing was spent", () => {
    render(<TripDayChart start="2026-08-10" end="2026-08-14" days={days("2026-08-10", 5, () => 0)} />);
    expect(screen.queryByText(/Biggest/)).not.toBeInTheDocument();
  });

  it("draws every day of the trip so far, including days with nothing logged", () => {
    render(<TripDayChart start="2026-12-04" end="2027-01-15" today="2026-12-13" days={[{ date: "2026-12-12", pence: 850 }, { date: "2026-12-13", pence: 29850 }]} />);
    // 4–13 Dec: 10 days so far, of a 43-day trip.
    expect(screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]")).toHaveLength(10);
  });
});
