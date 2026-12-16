import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "./Checkbox";
import { has44Target } from "./testing";

const box = (input: HTMLElement) => input.nextElementSibling!;

describe("Checkbox", () => {
  it("is 24 with radius 6; empty has the Field border", () => {
    render(<Checkbox label="Pret A Manger" checked={false} onChange={() => {}} />);
    const input = screen.getByRole("checkbox", { name: "Pret A Manger" });
    expect(box(input)).toHaveClass("size-checkbox", "rounded-check", "border-2", "border-border-field");
  });

  it("keeps the 2px Field grey edge when empty, never a brand or line-grey edge (R74, confirmed 16 Dec)", () => {
    render(<Checkbox label="Pret A Manger" checked={false} onChange={() => {}} />);
    const edge = box(screen.getByRole("checkbox", { name: "Pret A Manger" })).className;
    expect(edge).toMatch(/\bborder-border-field\b/);
    expect(edge).not.toMatch(/border-accent|border-border-line|border-border(?![\w-])/);
  });

  it("ticked is brand filled with a white tick", () => {
    render(<Checkbox label="Pret A Manger" checked onChange={() => {}} />);
    const input = screen.getByRole("checkbox", { name: "Pret A Manger" });
    expect(input).toBeChecked();
    expect(box(input)).toHaveClass("bg-accent", "border-transparent", "text-accent-ink");
    expect(box(input).querySelector("svg")?.getAttribute("class")).toContain("lucide-check");
  });

  it("is a native checkbox: reachable by keyboard, reports the new value, with a 44 target", () => {
    const onChange = vi.fn();
    render(<Checkbox label="Pret A Manger" hideLabel checked={false} onChange={onChange} />);
    const input = screen.getByRole("checkbox", { name: "Pret A Manger" });
    expect(input.tabIndex).toBe(0);
    fireEvent.click(input);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(has44Target(input.closest("label")!)).toBe(true);
  });
});
