import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MiniCard } from "./MiniCard";

describe("MiniCard (H3-5's trip money and cash)", () => {
  it("is a compact card, 12 inside: a 28 circle and its label, the amount at 17/600, a 12 line, and an optional text action", () => {
    const { container } = render(<MiniCard icon="wallet" tone="brand" label="Trip money" amount="£1,514.42" line="for card payments" action={{ label: "Take out cash", href: "/expenses/cash/new" }} />);
    expect(container.firstElementChild).toHaveClass("rounded-lg", "bg-card", "shadow-card", "p-3");
    expect(container.querySelector(".size-icon-circle-sm")).not.toBeNull();
    expect(screen.getByText("£1,514.42")).toHaveClass("text-heading", "font-semibold");
    expect(screen.getByText("for card payments")).toHaveClass("text-micro", "text-muted");
    expect(screen.getByRole("link", { name: "Take out cash" })).toHaveAttribute("href", "/expenses/cash/new");
  });
});
