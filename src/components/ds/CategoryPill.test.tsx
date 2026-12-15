import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryPill } from "./CategoryPill";
import { has44Target } from "./testing";

describe("CategoryPill", () => {
  it("unselected is 40 tall, white with the light Control border", () => {
    render(<CategoryPill name="Grocery" icon="cart" colour={6} selected={false} onClick={() => {}} />);
    const pill = screen.getByRole("button", { name: "Grocery" });
    expect(pill).toHaveClass("h-pill", "rounded-pill", "bg-card", "border-border-control", "text-text");
    expect(pill).toHaveAttribute("aria-pressed", "false");
  });

  it("selected is brand tint, brand border and brand-dark text", () => {
    render(<CategoryPill name="Eating out & Socialising" icon="utensils" colour={5} selected onClick={() => {}} />);
    const pill = screen.getByRole("button", { name: "Eating out & Socialising" });
    expect(pill).toHaveClass("bg-accent-tint", "border-accent-fg", "text-accent-tint-ink", "font-semibold");
    expect(pill).toHaveAttribute("aria-pressed", "true");
  });

  it("has its icon on the left in the category's colour", () => {
    render(<CategoryPill name="Transport" icon="bus" colour={1} selected={false} onClick={() => {}} />);
    const pill = screen.getByRole("button", { name: "Transport" });
    const icon = pill.firstElementChild!;
    expect(icon).toHaveClass("text-chart-1");
    expect(icon.querySelector("svg")?.getAttribute("class")).toContain("lucide-bus");
  });

  it("taps, by keyboard too, with a 44 target", () => {
    const onClick = vi.fn();
    render(<CategoryPill name="Shopping" icon="bag" colour={4} selected={false} onClick={onClick} />);
    const pill = screen.getByRole("button", { name: "Shopping" });
    fireEvent.click(pill);
    expect(onClick).toHaveBeenCalledOnce();
    expect(pill.tabIndex).toBe(0);
    expect(has44Target(pill)).toBe(true);
  });
});
