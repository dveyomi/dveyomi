import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import { BottomNav } from "./BottomNav";

let pathname = "/budget";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

describe("BottomNav", () => {
  beforeEach(() => {
    pathname = "/budget";
  });

  it("three tabs in a 278 × 64 pill, the selected one in brand tint, then the +", () => {
    render(<BottomNav />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Expenses", "Budget", "Settings"]);
    expect(links[0].parentElement).toHaveClass("w-nav", "h-fab", "rounded-pill", "bg-card");
    expect(links[1]).toHaveAttribute("aria-current", "page");
    expect(links[1]).toHaveClass("bg-accent-tint", "text-accent-tint-ink");
    expect(links[0]).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("button", { name: "Add expense" })).toHaveClass("size-fab");
  });

  it("is hidden on focused routes", () => {
    pathname = "/expenses/new";
    const { container } = render(<BottomNav />);
    expect(container).toBeEmptyDOMElement();
  });

  it("the + opens the add menu", () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    expect(screen.getByRole("link", { name: "Add by voice" })).toBeInTheDocument();
  });
});
