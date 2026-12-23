import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MiniCard } from "./MiniCard";

describe("MiniCard (H3-5's trip money and cash)", () => {
  it("is a 14-padded card: a 28 circle and its label, the amount at 17/600, a 12 line, and an optional text action", () => {
    const { container } = render(<MiniCard icon="wallet" tone="brand" label="Trip money" amount="£1,514.42" line="for card payments" action={{ label: "Take out cash", href: "/expenses/cash/new" }} />);
    expect(container.firstElementChild).toHaveClass("rounded-lg", "bg-card", "shadow-card", "p-3.5");
    expect(container.querySelector(".size-icon-circle-sm")).not.toBeNull();
    expect(screen.getByText("£1,514.42")).toHaveClass("text-heading", "font-semibold");
    expect(screen.getByText("for card payments")).toHaveClass("text-micro", "text-muted");
    expect(screen.getByRole("link", { name: "Take out cash" })).toHaveAttribute("href", "/expenses/cash/new");
  });

  it("wide (full width, on its own): the same pieces, with the action on the right beside the amount", () => {
    const { container } = render(<MiniCard wide icon="banknote" tone={2} label="Cash" amount="£103.18" line="NT$4,215 left" action={{ label: "Take out cash", href: "/expenses/cash/new" }} />);
    const card = container.firstElementChild!;
    expect(card).toHaveClass("rounded-lg", "bg-card", "shadow-card", "p-3.5", "flex-row", "items-center");
    expect(card).toHaveAttribute("data-wide");
    expect(screen.getByText("£103.18")).toHaveClass("text-heading", "font-semibold");
    expect(card.lastElementChild).toBe(screen.getByRole("link", { name: "Take out cash" }));
    expect(screen.getByRole("link", { name: "Take out cash" })).toHaveClass("shrink-0");
  });
});
