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

  it("matches the board: a 26 icon in the 56 circle, 4 above the title, a 280 line, 12 on top (D11)", () => {
    const { container } = render(<EmptyState icon="cart" title="No categories yet" body="Split your spending money." />);
    expect(container.firstElementChild).toHaveClass("pt-3");
    expect(container.querySelector(".size-14 svg")).toHaveClass("size-6.5");
    expect(screen.getByRole("heading", { name: "No categories yet" })).toHaveClass("mt-1");
    expect(screen.getByText("Split your spending money.")).toHaveClass("max-w-70");
  });

  it("can go without an action", () => {
    render(<EmptyState icon="cart" title="Nothing" body="Yet." />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("EmptyState on its own screen (E5)", () => {
  it("is a card with a 20 title, suggestions under the line and a full-width 52 action", () => {
    render(
      <EmptyState icon="repeat" size="screen" title="Add what you pay regularly" body="They'll show on the calendar before they're due." action={{ label: "Add a recurring payment", href: "/expenses/recurring/new" }}>
        <span>Rent</span>
      </EmptyState>,
    );
    const title = screen.getByRole("heading", { name: "Add what you pay regularly" });
    expect(title).toHaveClass("text-title", "font-semibold");
    const card = title.closest("section")!;
    expect(card).toHaveClass("rounded-lg", "bg-card", "shadow-card");
    const link = screen.getByRole("link", { name: "Add a recurring payment" });
    expect(link).toHaveClass("h-button", "w-full");
    // The suggestions sit between the line and the action.
    expect(screen.getByText("Rent").compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
