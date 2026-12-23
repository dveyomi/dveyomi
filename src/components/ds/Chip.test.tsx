import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Chip } from "./Chip";
import { has44Target } from "./testing";

describe("Chip", () => {
  it("a chip you read carries data-badge, so the layout check sees it wrap (design-system-rules §6)", () => {
    render(<Chip size="read" tone="positive">Done</Chip>);
    expect(screen.getByText("Done")).toHaveAttribute("data-badge");
  });

  it("is 24 tall to read, as plain text that never wraps", () => {
    render(<Chip size="read" tone="brand">Now</Chip>);
    const chip = screen.getByText("Now");
    expect(chip.tagName).toBe("SPAN");
    expect(chip).toHaveClass("h-chip", "rounded-pill", "bg-accent-tint", "text-accent-tint-ink", "whitespace-nowrap");
  });

  it("is 28 tall to tap, a button with a 44 target", () => {
    const onClick = vi.fn();
    render(<Chip size="tap" tone="brand" onClick={onClick}>£122.98 in bills</Chip>);
    const chip = screen.getByRole("button", { name: "£122.98 in bills" });
    expect(chip).toHaveClass("h-chip-tap");
    expect(has44Target(chip)).toBe(true);
    fireEvent.click(chip);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it.each([
    ["neutral", "bg-card-raised", "text-muted"],
    ["brand", "bg-accent-tint", "text-accent-tint-ink"],
    ["positive", "bg-positive-tint", "text-positive-fg"],
    ["warning", "bg-warning-tint", "text-warning-fg"],
    ["danger", "bg-danger-tint", "text-danger-fg"],
  ] as const)("tone %s uses its tint and its text-safe ink", (tone, bg, fg) => {
    render(<Chip size="read" tone={tone}>x</Chip>);
    expect(screen.getByText("x")).toHaveClass(bg, fg);
  });

  it("is 36 tall beside a screen title (the status: On track)", () => {
    render(<Chip size="header" tone="positive">On track</Chip>);
    expect(screen.getByText("On track")).toHaveClass("h-9", "px-3", "text-caption", "bg-positive-tint");
  });

  it("can be a link, 28 tall with a 44 hit area (B1 bills chip opens Recurring)", () => {
    render(<Chip size="tap" tone="brand" href="/expenses/recurring">£122.98 in bills by 23 Dec</Chip>);
    const link = screen.getByRole("link", { name: "£122.98 in bills by 23 Dec" });
    expect(link).toHaveAttribute("href", "/expenses/recurring");
    expect(link).toHaveClass("h-chip-tap", "bg-accent-tint", "text-accent-tint-ink");
  });
});
