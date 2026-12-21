import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeaderButton } from "./HeaderButton";

describe("HeaderButton (B1 Trips)", () => {
  it("is a 44-tall grey pill link with its icon and label, 15/600", () => {
    render(<HeaderButton href="/expenses/trips" icon="plane">Trips</HeaderButton>);
    const link = screen.getByRole("link", { name: "Trips" });
    expect(link).toHaveAttribute("href", "/expenses/trips");
    expect(link).toHaveClass("h-icon-button", "rounded-pill", "bg-card-raised", "text-row", "font-semibold", "pl-3", "pr-3.5", "gap-1.5");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
