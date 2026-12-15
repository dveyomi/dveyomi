import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it("centres a brand icon circle, the title (17/600), one line and one 48 action (D11)", () => {
    const { container } = render(
      <EmptyState icon="cart" title="No categories yet" body="Split your spending money." action={{ label: "Add category", href: "/budget/categories/new" }} />,
    );
    expect(container.querySelector(".bg-accent-tint")).not.toBeNull();
    expect(screen.getByRole("heading", { name: "No categories yet" })).toHaveClass("text-heading", "font-semibold");
    expect(screen.getByText("Split your spending money.")).toHaveClass("text-label", "text-muted");
    const link = screen.getByRole("link", { name: "Add category" });
    expect(link).toHaveAttribute("href", "/budget/categories/new");
    expect(link).toHaveClass("h-button-card", "bg-accent");
  });

  it("can go without an action", () => {
    render(<EmptyState icon="cart" title="Nothing" body="Yet." />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
