import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IconCircle } from "./IconCircle";

describe("IconCircle", () => {
  it("is 40 in lists, 48 in a detail header, 28 in trip-money cards", () => {
    const { container, rerender } = render(<IconCircle icon="cart" tone={6} />);
    expect(container.firstElementChild).toHaveClass("size-icon-circle", "rounded-pill");
    rerender(<IconCircle icon="cart" tone={6} size="lg" />);
    expect(container.firstElementChild).toHaveClass("size-icon-circle-lg");
    rerender(<IconCircle icon="cart" tone={6} size="sm" />);
    expect(container.firstElementChild).toHaveClass("size-icon-circle-sm");
  });

  it("takes the category's tint and ink, or brand or sky", () => {
    const { container, rerender } = render(<IconCircle icon="cart" tone={6} />);
    expect(container.firstElementChild).toHaveClass("bg-chart-6/15", "text-chart-6");
    rerender(<IconCircle icon="wallet" tone="brand" />);
    expect(container.firstElementChild).toHaveClass("bg-accent-tint", "text-accent-tint-ink");
    rerender(<IconCircle icon="plane" tone="sky" />);
    expect(container.firstElementChild).toHaveClass("bg-sky-tint", "text-sky-ink");
  });
});

describe("IconCircle working (C12)", () => {
  it("is green for money that's still yours (H4-8's cash)", () => {
    const { container } = render(<IconCircle icon="banknote" tone="positive" />);
    expect(container.firstElementChild).toHaveClass("bg-positive-tint", "text-positive-fg");
  });

  it("is brand-filled with the accent ink while something is being worked on", () => {
    const { container } = render(<IconCircle icon="loader" tone="working" />);
    expect(container.firstElementChild).toHaveClass("bg-accent", "text-accent-ink");
  });
});

describe("IconCircle neutral (F3's money in and out)", () => {
  it("is the Fill grey with Ink 2", () => {
    const { container } = render(<IconCircle icon="arrow-up" tone="neutral" />);
    expect(container.firstElementChild).toHaveClass("bg-card-raised", "text-muted");
  });
});
