import { fireEvent, render, screen, within } from "@testing-library/react";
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
    expect(screen.getByText(/^Biggest week: .* – .*, £.*\. Tap a week to see its days\.$/)).toBeInTheDocument();
  });

  it("says so when nothing was spent", () => {
    render(<TripDayChart start="2026-08-10" end="2026-08-14" days={days("2026-08-10", 5, () => 0)} />);
    expect(screen.queryByText(/Biggest/)).not.toBeInTheDocument();
  });

  it("while the trip runs, draws every day so far (nothing logged as a stub) and none still to come (§3)", () => {
    render(<TripDayChart start="2026-12-04" end="2027-01-15" today="2026-12-13" days={[{ date: "2026-12-12", pence: 850 }, { date: "2026-12-13", pence: 29850 }]} />);
    const bars = screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]");
    // 4–13 Dec so far: 10 bars that fill the card; 14 Dec – 15 Jan aren't drawn.
    expect(bars).toHaveLength(10);
    expect(Array.from(bars).filter((b) => b.hasAttribute("data-future"))).toHaveLength(0);
    // The axis runs from the first day to today.
    expect(screen.getByText("13")).toBeInTheDocument();
  });

  it("while the trip runs, highlights today's bar and names no biggest day (board J11)", () => {
    render(<TripDayChart start="2026-12-04" end="2027-01-15" today="2026-12-13" days={[{ date: "2026-12-05", pence: 5830 }, { date: "2026-12-13", pence: 2317 }]} />);
    const bars = screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]");
    // 13 Dec is the 10th day; the days after it are still to come.
    expect(bars[9]).toHaveAttribute("data-highlight");
    expect(bars[1]).not.toHaveAttribute("data-highlight");
    expect(screen.queryByText(/Biggest/)).not.toBeInTheDocument();
  });

  it("past bars are brand soft, as H4-2 and DK-H4-2 draw them; the highlighted one brand (Task 13)", () => {
    render(<TripDayChart start="2026-12-04" end="2027-01-15" today="2026-12-13" days={[{ date: "2026-12-05", pence: 5830 }, { date: "2026-12-13", pence: 2317 }]} />);
    const bars = screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]");
    expect(bars[1]).toHaveClass("bg-accent-banner-border");
    expect(bars[1]).not.toHaveClass("bg-accent-tint");
    expect(bars[9]).toHaveClass("bg-accent");
  });

  it("bar tops are 4 px; 2 px once there are 26 or more bars, under 12 px wide on a phone (28 Dec)", () => {
    const { unmount } = render(<TripDayChart start="2026-08-10" end="2026-08-23" days={days("2026-08-10", 14, () => 5000)} />);
    const fourteen = screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]");
    expect(fourteen[0]).toHaveClass("rounded-t-bar");
    expect(fourteen[0]).not.toHaveClass("rounded-t-sm");
    unmount();
    render(<TripDayChart start="2026-08-01" end="2026-08-30" days={days("2026-08-01", 30, () => 5000)} />);
    const thirty = screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]");
    expect(thirty[0]).toHaveClass("rounded-t-bar-thin");
  });

  it("a trip of 1 to 3 days keeps its bars a fixed width, centred (H5-5)", () => {
    render(<TripDayChart start="2026-06-06" end="2026-06-07" days={[{ date: "2026-06-06", pence: 14670 }, { date: "2026-06-07", pence: 9080 }]} />);
    expect(screen.getByRole("img", { name: /Each day/ })).toHaveAttribute("data-fixed");
    expect(screen.getByText("Biggest day: Sat 6 Jun, £146.70")).toBeInTheDocument();
  });

  it("stops the scale at about 3× the average: the tall day gets a break mark and its amount (H5-6)", () => {
    render(<TripDayChart start="2026-07-03" end="2026-07-12" days={days("2026-07-03", 10, (i) => (i === 2 ? 91200 : 3800))} />);
    const bars = screen.getByRole("img", { name: /Each day/ }).querySelectorAll("[data-bar]");
    expect(bars[2]).toHaveAttribute("data-break");
    expect(screen.getByText("£912")).toBeInTheDocument();
    expect(Array.from(bars).filter((b) => b.hasAttribute("data-break"))).toHaveLength(1);
  });

  it("tapping a week opens its days: spent, a day, each day and the biggest (H5-1, H5-2)", () => {
    // 91 days from Thu 4 Feb; the week of Mon 15 Mar is the big one.
    render(<TripDayChart start="2027-02-04" end="2027-05-05" days={days("2027-02-04", 91, (i) => (i === 40 ? 15293 : i >= 39 && i <= 45 ? 8500 : 2000))} />);
    fireEvent.click(screen.getByRole("button", { name: /15 Mar – 21 Mar/ }));
    const sheet = screen.getByRole("dialog", { name: "15 Mar – 21 Mar" });
    expect(sheet).toHaveTextContent("Spent this week£662.93");
    expect(sheet).toHaveTextContent("A day£94.70");
    expect(within(sheet).getByText("Biggest day: Tue 16 Mar, £152.93")).toBeInTheDocument();
    expect(within(sheet).getAllByText(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+$/)).toHaveLength(7);
  });

  it("labels each bar with its day for up to 2 weeks, and the start, middle and end after that (boards J11, J16)", () => {
    const { container, unmount } = render(<TripDayChart start="2026-12-04" end="2026-12-13" today="2026-12-13" days={[]} />);
    expect(Array.from(container.querySelectorAll("[data-labels] span")).map((s) => s.textContent)).toEqual(["4", "5", "6", "7", "8", "9", "10", "11", "12", "13"]);
    unmount();
    const long = render(<TripDayChart start="2026-12-04" end="2027-01-15" days={[]} />);
    expect(Array.from(long.container.querySelectorAll("[data-labels] span")).map((s) => s.textContent)).toEqual(["4 Dec", "25 Dec", "15 Jan"]);
  });
});
