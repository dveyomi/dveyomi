import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/i18n/client";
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

describe("Money fitRing (B7a)", () => {
  it("is the ring's total, made smaller for a long amount so it stays in the hole", () => {
    render(<Money pence={12345678} size="fitRing" />);
    const el = screen.getByText("£123,456.78");
    expect(el).toHaveClass("font-semibold");
    expect(el.getAttribute("style")).toContain("min(var(--text-ring), calc(100cqi / 6.60))");
  });

  it("the starts-short roll: digits the shorter amount doesn't have stay in place and fade out (R113, £1,020.00 → £980.00)", () => {
    const { container } = render(<Money pence={98000} rollFrom={102000} size="card" />);
    const roll = container.querySelector("[data-roll]")!;
    const gone = [...roll.querySelectorAll("[data-gone]")];
    expect(gone.map((g) => g.textContent).join("")).toBe("£1");
    for (const g of gone) expect(g).toHaveClass("animate-short-fade-out");
    // Kept before the rest, so nothing slides sideways.
    expect(roll.firstElementChild).toBe(gone[0]);
    expect(screen.getByText("£980.00")).toHaveClass("sr-only");
  });
});

// Moved from the old src/components/ui/currency.test.tsx with Money itself (Task 14).
describe("Money in New Taiwan dollars", () => {
  it("writes whole dollars", () => {
    render(
      <I18nProvider locale="en-GB" currency="TWD">
        <Money pence={125000} />
      </I18nProvider>,
    );
    expect(screen.getByText("NT$1,250")).toBeInTheDocument();
  });
});
