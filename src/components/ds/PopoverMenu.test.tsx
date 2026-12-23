import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PopoverMenu } from "./PopoverMenu";
import { has44Target } from "./testing";

describe("PopoverMenu", () => {
  const onDelete = vi.fn();
  const items = [
    { label: "Edit", icon: "edit" as const, href: "/budget/c1/edit" },
    { label: "Delete category", icon: "trash" as const, onSelect: onDelete, tone: "danger" as const },
  ];

  it("is a bare ⋯ of 44 until opened", () => {
    render(<PopoverMenu label="More for Grocery" title="Grocery" items={items} />);
    const button = screen.getByRole("button", { name: "More for Grocery" });
    expect(has44Target(button)).toBe(true);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).not.toHaveClass("bg-card-raised");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens a card with the name, Edit, a divider and a red Delete, and no scrim", () => {
    const { container } = render(<PopoverMenu label="More for Grocery" title="Grocery" items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Grocery" }));
    const menu = screen.getByRole("menu", { name: "Grocery" });
    expect(menu).toHaveClass("bg-card", "rounded-md", "shadow-float");
    expect(screen.getByText("Grocery")).toHaveClass("text-caption", "text-muted");
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveAttribute("href", "/budget/c1/edit");
    expect(screen.getByRole("menuitem", { name: "Delete category" })).toHaveClass("text-danger-fg");
    // Rows in a ⋯ menu are 44 tall, not the 52 of a picker row (D2, R79; 16 Dec).
    for (const item of screen.getAllByRole("menuitem")) {
      expect(item).toHaveClass("h-menu-row");
      expect(item).not.toHaveClass("min-h-picker");
    }
    expect(menu.querySelector("[aria-hidden=true].h-px")).not.toBeNull();
    expect(container.querySelector(".bg-scrim")).toBeNull();
    expect(screen.getByRole("button", { name: "More for Grocery" })).toHaveClass("bg-card-raised");
  });

  it("runs an item and closes; Escape closes too", () => {
    render(<PopoverMenu label="More" title="Grocery" items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete category" }));
    expect(onDelete).toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
