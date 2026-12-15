import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Money } from "./Money";

describe("Money", () => {
  it("shows a negative amount in danger when tone is auto", () => {
    render(<Money pence={-10000} />);
    const el = screen.getByText("-£100.00");
    expect(el).toHaveClass("text-danger-fg");
    expect(el).toHaveClass("tabular-nums");
  });

  it("does not colour a negative amount when tone is neutral", () => {
    render(<Money pence={-10000} tone="neutral" />);
    expect(screen.getByText("-£100.00")).not.toHaveClass("text-danger-fg");
  });

  it("size fit shrinks with its text length, so a long amount still fits its container", () => {
    render(<Money pence={2317345} size="fit" />);
    const el = screen.getByText("£23,173.45");
    // 10 characters at 0.6em each share the container's width (with room to spare, for a round hole), capped at display size.
    expect(el.getAttribute("style")).toContain("min(var(--text-display), calc(100cqi / 6.00))");
  });
});
