import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PopoverMenu } from "./PopoverMenu";
import { has44Target, stubLeaving } from "./testing";

describe("PopoverMenu", () => {
  const onDelete = vi.fn();
  const items = [
    { label: "Edit", icon: "edit" as const, href: "/budget/c1/edit" },
    { label: "Delete category", icon: "trash" as const, onSelect: onDelete, tone: "danger" as const },
  ];

  it("is a bare ⋯ of 44 until opened", () => {
    render(<PopoverMenu label="More for Grocery" items={items} />);
    const button = screen.getByRole("button", { name: "More for Grocery" });
    expect(has44Target(button)).toBe(true);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).not.toHaveClass("bg-card-raised");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens a card with Edit, a divider and a red Delete, no name at the top and no scrim (David, 24 Dec)", () => {
    const { container } = render(<PopoverMenu label="More for Grocery" items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Grocery" }));
    const menu = screen.getByRole("menu", { name: "More for Grocery" });
    expect(menu).toHaveClass("bg-card", "rounded-md", "shadow-float");
    expect(menu.querySelector("p")).toBeNull();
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

  it("keeps every item on one line and fits the card to the longest (audit 24 Dec: Move to another fund wrapped)", () => {
    render(<PopoverMenu label="More for Emergency savings" items={[...items, { label: "Move to another fund", icon: "move" as const, href: "/x" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Emergency savings" }));
    expect(screen.getByRole("menu")).toHaveClass("w-max", "min-w-53");
    expect(screen.getByRole("menu")).not.toHaveClass("w-53");
    for (const item of screen.getAllByRole("menuitem")) expect(item).toHaveClass("whitespace-nowrap", "text-left");
  });

  it("runs an item and closes; Escape closes too", () => {
    render(<PopoverMenu label="More" items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete category" }));
    expect(onDelete).toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("grows out of the ⋯, and a copy shrinks back into it on close (R146, Motion 4A)", async () => {
    const end = stubLeaving();
    const { container } = render(<PopoverMenu label="More" items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("menu")).toHaveClass("animate-menu-in", "origin-menu", "motion-reduce:animate-none");
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(container.querySelector("[data-leaving]")).toHaveClass("animate-menu-out");
    await end();
    expect(container.querySelector("[data-leaving]")).toBeNull();
  });
});
