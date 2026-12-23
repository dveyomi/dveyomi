import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkCircle } from "./MarkCircle";
import { StepHeading, StepProgress } from "./StepHeading";

describe("setup's step pieces (A1b, A2, A3, A3b)", () => {
  it("StepHeading: the question 24/600 with tight tracking, the explanation 15 Ink 2 under it", () => {
    render(<StepHeading title="Pick your categories" body="Untick any you don't need." />);
    expect(screen.getByRole("heading", { level: 2, name: "Pick your categories" })).toHaveClass("text-figure", "font-semibold", "tracking-step");
    expect(screen.getByText("Untick any you don't need.")).toHaveClass("text-row", "text-muted", "mt-1.5");
  });

  it("StepHeading focus: takes focus when asked (a step change) and again when the step changes, never otherwise", () => {
    const { rerender } = render(<StepHeading title="One" body="b" />);
    expect(screen.getByRole("heading", { name: "One" })).not.toHaveFocus();
    rerender(<StepHeading title="Two" body="b" focus />);
    const two = screen.getByRole("heading", { name: "Two" });
    expect(two).toHaveFocus();
    expect(two).toHaveAttribute("tabindex", "-1");
    expect(two).toHaveClass("outline-none");
    rerender(<StepHeading title="Three" body="b" focus />);
    expect(screen.getByRole("heading", { name: "Three" })).toHaveFocus();
  });

  it("StepProgress: three 4 bars, 6 apart, brand up to the step and track after, read as Step 2 of 3", () => {
    const { container } = render(<StepProgress step={2} of={3} label="Step 2 of 3" />);
    const bar = screen.getByRole("progressbar", { name: "Step 2 of 3" });
    expect(bar).toHaveAttribute("aria-valuenow", "2");
    expect(bar).toHaveClass("flex", "gap-1.5");
    const parts = container.querySelectorAll("[data-step]");
    expect(parts).toHaveLength(3);
    expect([...parts].map((p) => p.classList.contains("bg-accent"))).toEqual([true, true, false]);
    expect(parts[2]).toHaveClass("bg-track", "h-1", "rounded-pill");
  });

  it("MarkCircle: a 40 brand-tint circle with the number 15/600 in brand ink", () => {
    render(<MarkCircle>1</MarkCircle>);
    expect(screen.getByText("1")).toHaveClass("size-icon-circle", "bg-accent-tint", "text-accent-tint-ink", "text-row", "font-semibold", "tabular-nums");
  });
});
