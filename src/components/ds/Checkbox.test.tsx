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
    expect(edge).not.toMatch(/border-(?:accent|border-line|border(?![\w-]))/);
  });

  it("ticked is brand filled with a white tick, edged in the Selected border (DS7; dark is lighter than the fill, DK-C13)", () => {
    render(<Checkbox label="Pret A Manger" checked onChange={() => {}} />);
    const input = screen.getByRole("checkbox", { name: "Pret A Manger" });
    expect(input).toBeChecked();
    expect(box(input)).toHaveClass("bg-accent", "border-accent-selected", "text-accent-ink");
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

  it("look=row (A3): a 64 row of its own, category circle, name 15/500, the box at the end; the whole row ticks", () => {
    const onChange = vi.fn();
    render(<Checkbox look="row" icon="gift" tone={5} label="Gifts" checked={false} onChange={onChange} />);
    const box = screen.getByRole("checkbox", { name: "Gifts" });
    const row = box.closest("label")!;
    expect(row).toHaveClass("min-h-row", "w-full", "border-b", "last:border-b-0");
    expect(screen.getByText("Gifts")).toHaveClass("text-row", "font-medium", "truncate");
    fireEvent.click(screen.getByText("Gifts"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("lead (H4-11): the box first, then the circle, name over a line, and the price at the end; the whole row ticks", () => {
    const onChange = vi.fn();
    render(<Checkbox look="lead" label="EVA Air" line="London–Taipei · Transport" end="£689.00" icon="plane" tone={1} checked={false} onChange={onChange} />);
    const box = screen.getByRole("checkbox", { name: "EVA Air, London–Taipei · Transport, £689.00" });
    const row = box.closest("label")!;
    expect(row).toHaveClass("min-h-row", "gap-3");
    expect(row).toHaveTextContent("London–Taipei · Transport");
    expect(row.lastElementChild).toHaveTextContent("£689.00");
    expect(row.querySelector("[data-box]")).toBe(row.children[1]);
    fireEvent.click(row);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
