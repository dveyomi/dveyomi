import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CalendarDay } from "./CalendarDay";

const base = { label: "Tuesday 24 November, £42.10 spent", day: "24", onClick: () => {} };

describe("CalendarDay (B1, B2, B4)", () => {
  it("a past day: 52 tall, radius 10, the screen fill, the date 12/600 over the amount 11/600, and a 3 bar", () => {
    render(<CalendarDay {...base} state="past" amount={{ text: "£42", tone: "spent" }} bar={{ percent: 36, broken: false }} />);
    const cell = screen.getByRole("button", { name: base.label });
    expect(cell).toHaveClass("h-13", "rounded-cell", "bg-bg");
    expect(screen.getByText("24")).toHaveClass("text-micro", "font-semibold", "text-text");
    expect(screen.getByText("£42")).toHaveClass("text-cell", "font-semibold", "text-text");
    const fill = cell.querySelector<HTMLElement>("[data-bar] > [data-fill]")!; // the fill is the mark the dark audit measures on its track
    expect(cell.querySelector("[data-bar]")).toHaveClass("h-bar-cal", "bg-border-line");
    expect(fill).toHaveClass("bg-accent-soft");
    expect(fill.style.width).toBe("36%");
    expect(cell.querySelector("[data-break]")).toBeNull();
  });

  it("a day past the scale fills the bar and gets a break mark", () => {
    render(<CalendarDay {...base} state="past" amount={{ text: "£950", tone: "spent" }} bar={{ percent: 100, broken: true }} />);
    expect(screen.getByRole("button").querySelector("[data-break]")).not.toBeNull();
  });

  it("today: brand tint, a 2 brand border, the date in brand ink", () => {
    render(<CalendarDay {...base} state="today" />);
    expect(screen.getByRole("button")).toHaveClass("bg-accent-tint", "border-2", "border-accent-selected");
    expect(screen.getByRole("button")).toHaveAttribute("aria-current", "date");
    expect(screen.getByText("24")).toHaveClass("text-accent-tint-ink");
  });

  it("a day ahead: white with the line border, the date in Ink 3, a payment due in a dashed brand chip", () => {
    render(<CalendarDay {...base} state="future" amount={{ text: "£12", tone: "due" }} />);
    expect(screen.getByRole("button")).toHaveClass("bg-card", "border", "border-border-line");
    expect(screen.getByText("24")).toHaveClass("text-muted-2");
    expect(screen.getByText("£12")).toHaveClass("text-nano", "border-dashed", "border-accent-soft", "text-accent-tint-ink");
  });

  it("the tapped day is Ink with white words, and says it is pressed", () => {
    const onClick = vi.fn();
    render(<CalendarDay {...base} onClick={onClick} state="past" selected amount={{ text: "£128", tone: "spent" }} />);
    const cell = screen.getByRole("button");
    expect(cell).toHaveClass("bg-inverse");
    expect(cell).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("£128")).toHaveClass("text-accent-ink");
    fireEvent.click(cell);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("a tapped day ahead keeps its dashed chip, in white (B3)", () => {
    render(<CalendarDay {...base} onClick={vi.fn()} state="future" selected amount={{ text: "£35", tone: "due" }} />);
    expect(screen.getByText("£35")).toHaveClass("border-dashed", "border-accent-ink", "text-accent-ink");
  });

  it("money back is +£20 in green (B4); a payment added automatically is an ordinary day (R38a: no amber chip)", () => {
    render(<CalendarDay {...base} state="past" amount={{ text: "+£20", tone: "refund" }} />);
    expect(screen.getByText("+£20")).toHaveClass("text-positive-fg");
    // @ts-expect-error R38a removed the "unchecked" tone.
    const tone: Parameters<typeof CalendarDay>[0]["amount"] = { text: "£35", tone: "unchecked" };
    void tone;
  });

  it("a trip day is striped with a small plane (B4)", () => {
    render(<CalendarDay {...base} state="past" trip />);
    const cell = screen.getByRole("button");
    expect(cell).toHaveClass("trip-stripes");
    expect(cell.querySelector("[data-trip] svg")?.getAttribute("class")).toContain("lucide-plane");
  });
});
