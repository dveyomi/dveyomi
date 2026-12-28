import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Tooltip } from "./Tooltip";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)}>Spent</button>
      <Tooltip text="£1,529.25 spent of £3,886.23" anchorPercent={36} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

describe("Tooltip", () => {
  it("shows nothing until open", () => {
    render(<Tooltip text="x" anchorPercent={36} open={false} onClose={() => {}} />);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("is the Ink surface, white 13 text, radius 12, with a point at the anchor", () => {
    const { container } = render(<Tooltip text="£1,529.25 spent of £3,886.23" anchorPercent={36} open onClose={() => {}} />);
    const tip = screen.getByRole("tooltip");
    expect(tip).toHaveClass("bg-inverse", "text-accent-ink", "text-caption", "rounded-field");
    const point = container.querySelector("[data-tooltip-point]")!;
    expect(point).toHaveClass("bg-inverse");
    expect(point.getAttribute("style")).toContain("36%");
  });

  it("closes on a second tap (it covers the screen while open) and on a tap on itself", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Spent" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("£1,529.25 spent of £3,886.23");
    // While open, a backdrop covers the screen, so the second tap on the bar lands on it.
    fireEvent.click(document.querySelector("[data-tooltip-backdrop]")!);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Spent" }));
    fireEvent.click(screen.getByRole("tooltip"));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<Tooltip text="x" anchorPercent={36} open onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("keeps the box inside its container at either end", () => {
    const { rerender } = render(<Tooltip text="x" anchorPercent={0} open onClose={() => {}} />);
    expect(screen.getByRole("tooltip").getAttribute("style")).toContain("left: 0%");
    rerender(<Tooltip text="x" anchorPercent={140} open onClose={() => {}} />);
    const style = screen.getByRole("tooltip").getAttribute("style")!;
    expect(style).toContain("left: 100%");
    expect(style).toContain("translateX(-100%)");
  });
});
