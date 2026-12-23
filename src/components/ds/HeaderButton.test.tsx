import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HeaderButton } from "./HeaderButton";

describe("HeaderButton (B1 Trips)", () => {
  it("is a 44-tall grey pill link with its icon and label, 15/600", () => {
    render(<HeaderButton href="/expenses/trips" icon="plane">Trips</HeaderButton>);
    const link = screen.getByRole("link", { name: "Trips" });
    expect(link).toHaveAttribute("href", "/expenses/trips");
    expect(link).toHaveClass("h-icon-button", "rounded-pill", "bg-card-raised", "text-row", "font-semibold", "pl-3", "pr-3.5", "gap-1.5");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("a menu button (A1's English ⌄): opens a sheet, the chevron after the label, named for what it holds", () => {
    const onClick = vi.fn();
    render(<HeaderButton icon="globe" onClick={onClick} label="Language: English" menu>English</HeaderButton>);
    const button = screen.getByRole("button", { name: "Language: English" });
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveClass("h-icon-button", "rounded-pill", "bg-card-raised");
    expect(button.querySelectorAll("svg")).toHaveLength(2);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
