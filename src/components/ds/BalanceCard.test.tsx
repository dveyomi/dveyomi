import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BalanceCard } from "./BalanceCard";

describe("BalanceCard (X-CashC, H3-5n's Cash row)", () => {
  it("one row: a 40 icon circle, the amount (17/600), a line, and a tinted 44 button on the right", () => {
    const { container } = render(<BalanceCard icon="banknote" tone={2} amount="£103.18" line="NT$4,215 cash left" action={{ label: "Take out cash", href: "/expenses/cash/new" }} />);
    const card = container.firstElementChild!;
    expect(card).toHaveAttribute("data-balance-card");
    expect(card).toHaveClass("rounded-lg", "bg-card", "shadow-card", "p-4", "flex", "items-center", "gap-3");
    expect(screen.getByText("£103.18")).toHaveClass("text-heading", "font-semibold");
    expect(screen.getByText("NT$4,215 cash left")).toHaveClass("text-caption", "text-muted");
    const link = screen.getByRole("link", { name: "Take out cash" });
    expect(link).toHaveAttribute("href", "/expenses/cash/new");
    expect(link).toHaveClass("bg-accent-tint", "text-accent-tint-ink", "h-icon-button", "rounded-pill", "shrink-0");
    expect(card.lastElementChild).toBe(link);
  });
});
