import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChoicePills } from "./ChoicePills";
import { has44Target } from "./testing";

describe("ChoicePills (F6's 0% 20% 30% 50%)", () => {
  it("is a named radio group of equal 36 pills; the picked one is brand tint with a brand edge", () => {
    const onChange = vi.fn();
    render(<ChoicePills label="Share for Investment" value="20" onChange={onChange} options={["0", "20", "30", "50"].map((v) => ({ value: v, label: `${v}%` }))} />);
    const group = screen.getByRole("radiogroup", { name: "Share for Investment" });
    expect(group).toHaveClass("flex", "gap-1.5");
    const picked = screen.getByRole("radio", { name: "20%" });
    expect(picked).toHaveAttribute("aria-checked", "true");
    expect(picked).toHaveClass("h-9", "flex-1", "bg-accent-tint", "text-accent-tint-ink", "border-accent-selected");
    const other = screen.getByRole("radio", { name: "50%" });
    expect(other).toHaveClass("border-border-control", "bg-card");
    for (const r of screen.getAllByRole("radio")) expect(has44Target(r)).toBe(true);
    fireEvent.click(other);
    expect(onChange).toHaveBeenCalledWith("50");
  });

  it("is one Tab stop (the picked pill, or the first with none), and the arrow keys, Home and End move and pick", () => {
    const onChange = vi.fn();
    const options = ["0", "20", "30", "50"].map((v) => ({ value: v, label: `${v}%` }));
    const { rerender } = render(<ChoicePills label="Share" value="20" onChange={onChange} options={options} />);
    expect(screen.getAllByRole("radio").map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1]);
    const picked = screen.getByRole("radio", { name: "20%" });
    fireEvent.keyDown(picked, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("30");
    expect(screen.getByRole("radio", { name: "30%" })).toHaveFocus();
    fireEvent.keyDown(picked, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("0");
    fireEvent.keyDown(picked, { key: "End" });
    expect(onChange).toHaveBeenLastCalledWith("50");
    fireEvent.keyDown(picked, { key: "Home" });
    expect(onChange).toHaveBeenLastCalledWith("0");
    rerender(<ChoicePills label="Share" value={null} onChange={onChange} options={options} />);
    expect(screen.getAllByRole("radio").map((r) => r.tabIndex)).toEqual([0, -1, -1, -1]);
  });
});
