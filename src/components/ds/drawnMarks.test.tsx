import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TripDayChart } from "../TripDayChart";
import { CalendarDay } from "./CalendarDay";
import { Donut } from "./Donut";
import { IconCircle } from "./IconCircle";
import { ProgressBar } from "./ProgressBar";
import { RowInput } from "./RowInput";
import { SearchField } from "./SearchField";
import { TextInput } from "./TextInput";
import { SplitBar } from "./SplitBar";

// Every mark the dark audit measures names the component that draws it (data-drawn), so a pair a board draws
// below the bar (src/design/drawnBelow.ts) is let through only on that component, never on a new one that
// happens to use the same two colours (Task 13, review 2).

describe("marks name what draws them (data-drawn)", () => {
  it("SplitBar's two parts are marks of the split bar", () => {
    const { container } = render(<SplitBar firstPercent={72} />);
    const parts = container.querySelectorAll("[data-fill]");
    expect(parts).toHaveLength(2);
    for (const p of parts) expect(p).toHaveAttribute("data-drawn", "split-bar");
  });

  it("ProgressBar: the default fill is the progress gradient, a category's is the category's, the earlier share is its own", () => {
    const { container, rerender } = render(<ProgressBar valuePercent={40} size="row" beforePercent={20} />);
    expect(container.querySelector("[data-fill]")).toHaveAttribute("data-drawn", "progress-gradient");
    expect(container.querySelector("[data-before]")).toHaveAttribute("data-drawn", "before-share");
    rerender(<ProgressBar valuePercent={40} size="row" colour={5} />);
    expect(container.querySelector("[data-fill]")).toHaveAttribute("data-drawn", "category");
    rerender(<ProgressBar valuePercent={40} size="row" tone="over" />);
    expect(container.querySelector("[data-fill]")).not.toHaveAttribute("data-drawn");
  });

  it("a category's icon circle is the category's; a brand one names nothing", () => {
    const { container, rerender } = render(<IconCircle icon="cart" tone={5} />);
    expect(container.firstElementChild).toHaveAttribute("data-drawn", "category");
    rerender(<IconCircle icon="cart" tone="brand" />);
    expect(container.firstElementChild).not.toHaveAttribute("data-drawn");
  });

  it("a donut's slices are the category's", () => {
    const { container } = render(<Donut label="x" slices={[{ key: "a", label: "A", pence: 100, percent: 100, series: 5 }]} />);
    expect(container.querySelector("[data-slice]")).toHaveAttribute("data-drawn", "category");
  });

  it("a calendar day's fill is the calendar fill", () => {
    const { container } = render(<CalendarDay day="24" label="24" state="past" onClick={() => {}} amount={{ text: "£42", tone: "default" as never }} bar={{ percent: 36, broken: false }} />);
    expect(container.querySelector("[data-fill]")).toHaveAttribute("data-drawn", "calendar-fill");
  });

  it("a trip's day bars are trip day bars", () => {
    const { container } = render(<TripDayChart start="2026-12-04" end="2026-12-10" today="2026-12-11" days={[{ date: "2026-12-05", pence: 5830 }]} />);
    const bars = container.querySelectorAll("[data-bar]:not([data-future])");
    expect(bars.length).toBeGreaterThan(0);
    for (const b of bars) expect(b).toHaveAttribute("data-drawn", "trip-day-bar");
  });
});

// A field whose border is on a wrapper (the input inside has none) marks that wrapper data-edge, so the dark audit
// measures the edge that shows the field (3:1).
describe("a wrapped field's edge is marked (data-edge)", () => {
  const edgeOf = (container: HTMLElement) => container.querySelector("input")!.closest("[data-edge]");
  it("SearchField", () => {
    const { container } = render(<SearchField label="Search" value="" onChange={() => {}} />);
    expect(edgeOf(container)).toHaveClass("border", "border-border-field");
  });
  it("RowInput", () => {
    const { container } = render(<RowInput label="Name" />);
    expect(edgeOf(container)).toHaveClass("border", "border-border-field");
  });
  it("TextInput, tall and leading; a plain one's edge is the input itself", () => {
    const { container, rerender } = render(<TextInput label="Income" size="tall" prefix="£" />);
    expect(edgeOf(container)).toHaveClass("border", "border-border-field");
    rerender(<TextInput label="Budget" leading="Budget each period" />);
    expect(edgeOf(container)).toHaveClass("border", "border-border-field");
    rerender(<TextInput label="Name" />);
    expect(edgeOf(container)).toBeNull();
    expect(container.querySelector("input")).toHaveClass("border", "border-border-field");
  });
});
