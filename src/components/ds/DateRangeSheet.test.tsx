import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DateRangeSheet } from "./DateRangeSheet";

const show = (start: string | null, end: string | null, onChange = vi.fn()) => {
  render(<DateRangeSheet title="Trip dates" open onClose={vi.fn()} start={start} end={end} onChange={onChange} month="2027-04" />);
  return onChange;
};

describe("DateRangeSheet (H1-8)", () => {
  it("shows the month, Monday first, with Done in the header", () => {
    show(null, null);
    expect(screen.getByRole("dialog", { name: "Trip dates" })).toBeInTheDocument();
    expect(screen.getByText("April 2027")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
  });

  it("the first tap starts the range, the second ends it", () => {
    const onChange = show(null, null);
    fireEvent.click(screen.getByRole("button", { name: "Sunday 4 April" }));
    expect(onChange).toHaveBeenLastCalledWith({ start: "2027-04-04", end: null });
  });

  it("with a start, a later day ends it; an earlier day starts again", () => {
    const onChange = show("2027-04-04", null);
    fireEvent.click(screen.getByRole("button", { name: "Sunday 18 April" }));
    expect(onChange).toHaveBeenLastCalledWith({ start: "2027-04-04", end: "2027-04-18" });
    fireEvent.click(screen.getByRole("button", { name: "Thursday 1 April" }));
    expect(onChange).toHaveBeenLastCalledWith({ start: "2027-04-01", end: null });
  });

  it("marks the ends and the days between, and says the range and its length", () => {
    show("2027-04-04", "2027-04-18");
    expect(screen.getByRole("button", { name: "Sunday 4 April" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Sunday 18 April" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Saturday 10 April" }).parentElement).toHaveAttribute("data-in-range");
    expect(screen.getByText("Sun 4 – Sun 18 Apr · 15 days")).toBeInTheDocument();
  });

  it("with both set, a tap starts a new range", () => {
    const onChange = show("2027-04-04", "2027-04-18");
    fireEvent.click(screen.getByRole("button", { name: "Tuesday 20 April" }));
    expect(onChange).toHaveBeenLastCalledWith({ start: "2027-04-20", end: null });
  });
});
