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
    expect(pill).toHaveClass("bg-accent-tint", "border-accent-selected", "text-accent-tint-ink", "font-semibold");
    expect(pill).toHaveAttribute("aria-pressed", "true");
  });

  it("has its icon on the left in the category's colour", () => {
    render(<CategoryPill name="Transport" icon="bus" colour={1} selected={false} onClick={() => {}} />);
    const pill = screen.getByRole("button", { name: "Transport" });
    const icon = pill.firstElementChild!;
    expect(icon).toHaveClass("text-chart-1");
    expect(icon.querySelector("svg")?.getAttribute("class")).toContain("lucide-bus");
  });

  it("ink: an option that isn't a category (C2's Repeat) has its icon in the pill's own text colour, both themes (C2, DK-C2)", () => {
    const { rerender } = render(<CategoryPill name="Repeat" icon="repeat" colour="ink" selected={false} onClick={() => {}} />);
    const icon = screen.getByRole("button", { name: "Repeat" }).firstElementChild!;
    expect(icon.getAttribute("class") ?? "").toBe("");
    expect(screen.getByRole("button", { name: "Repeat" })).toHaveClass("text-text");
    rerender(<CategoryPill name="Monthly" icon="repeat" colour="ink" selected onClick={() => {}} />);
    expect(screen.getByRole("button", { name: "Monthly" })).toHaveClass("text-accent-tint-ink");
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

describe("CategoryPill as a suggestion (E5)", () => {
  it("is a link with a brand + when given an href, the same 40 pill with the Control border", () => {
    render(<CategoryPill name="Council tax" icon="plus" colour="brand" href="/expenses/recurring/new?name=Council%20tax" />);
    const link = screen.getByRole("link", { name: "Council tax" });
    expect(link).toHaveAttribute("href", "/expenses/recurring/new?name=Council%20tax");
    expect(link).toHaveClass("h-pill", "rounded-pill", "border-border-control", "bg-card", "font-medium");
    expect(link.querySelector("svg")!.parentElement).toHaveClass("text-accent-fg");
    expect(has44Target(link)).toBe(true);
  });
});

describe("CategoryPill as an action (More, E8)", () => {
  it("is a plain button, not a toggle, when it has no selected state", () => {
    const onClick = vi.fn();
    render(<CategoryPill name="More" icon="more" colour="brand" onClick={onClick} />);
    const pill = screen.getByRole("button", { name: "More" });
    expect(pill).not.toHaveAttribute("aria-pressed");
    expect(pill).toHaveClass("h-pill", "border-border-control", "bg-card");
    fireEvent.click(pill);
    expect(onClick).toHaveBeenCalled();
  });

  it("without an icon it is a filter chip (B5): the name alone, pressed when picked", () => {
    const onClick = vi.fn();
    render(<CategoryPill name="Grocery" colour="brand" selected onClick={onClick} />);
    const pill = screen.getByRole("button", { name: "Grocery" });
    expect(pill.querySelector("svg")).toBeNull();
    expect(pill).toHaveAttribute("aria-pressed", "true");
    expect(pill).toHaveClass("h-pill", "bg-accent-tint");
  });

  it("add: a dashed brand pill that opens a form (C7 + New category)", () => {
    render(<CategoryPill name="New category" icon="plus" colour="brand" add onClick={vi.fn()} />);
    expect(screen.getByRole("button", { name: "New category" })).toHaveClass("border-dashed", "border-accent-fg", "text-accent-fg", "font-semibold");
  });

  it("flag: a trip pill has its flag in the icon spot (C10 Or towards a trip)", () => {
    render(<CategoryPill name="Japan" flag="🇯🇵" colour="brand" selected={false} onClick={vi.fn()} />);
    const b = screen.getByRole("button", { name: "Japan" });
    expect(b.querySelector("[data-flag]")).toHaveTextContent("🇯🇵");
    expect(b.querySelector("[data-flag]")).toHaveAttribute("aria-hidden", "true");
    expect(b.querySelector("svg")).toBeNull();
  });
});
