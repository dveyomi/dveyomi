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
    expect(links[1]).toHaveClass("text-accent-tint-ink");
    expect(nav.querySelector("[data-tab-pill]")).toHaveClass("bg-accent-tint", "rounded-pill");
    expect(links[0]).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("button", { name: "Add expense" })).toHaveClass("size-fab");
  });

  it("fills the selected tab's icon and keeps the others outlined (R80)", () => {
    const { rerender } = render(<BottomNav />);
    const icon = (name: string) => screen.getByRole("link", { name }).querySelector("svg")!.getAttribute("class");
    expect(icon("Budget")).toContain("lucide-gauge-filled");
    expect(icon("Expenses")).toContain("lucide-chart-pie");
    expect(icon("Expenses")).not.toContain("filled");
    expect(icon("Settings")).not.toContain("filled");
    pathname = "/expenses/recurring";
    rerender(<BottomNav />);
    expect(icon("Expenses")).toContain("lucide-pie-filled");
    expect(icon("Budget")).not.toContain("filled");
  });

  it("the tint pill sits under the selected tab and slides to the next one (MX7)", () => {
    const { rerender } = render(<BottomNav />);
    const pill = () => screen.getByRole("navigation", { name: "Main" }).querySelector<HTMLElement>("[data-tab-pill]")!;
    expect(pill().closest("[aria-hidden=true]")).not.toBeNull();
    expect(pill()).toHaveClass("tab-slide");
    expect(pill().style.transform).toBe("translateX(100%)");
    pathname = "/settings";
    rerender(<BottomNav />);
    expect(pill().style.transform).toBe("translateX(200%)");
    pathname = "/expenses";
    rerender(<BottomNav />);
    expect(pill().style.transform).toBe("translateX(0%)");
  });

  it("has no pill when no tab is current", () => {
    pathname = "/";
    render(<BottomNav />);
    expect(screen.getByRole("navigation", { name: "Main" }).querySelector("[data-tab-pill]")).toBeNull();
  });

  it("pops the new filled icon in on a tab change, not on the first paint, and every tab shrinks while pressed", () => {
    const { rerender } = render(<BottomNav />);
    const wrap = (name: string) => screen.getByRole("link", { name }).querySelector("[data-tab-icon]")!;
    expect(wrap("Budget")).not.toHaveClass("animate-tab-pop");
    pathname = "/settings";
    rerender(<BottomNav />);
    expect(wrap("Settings")).toHaveClass("animate-tab-pop");
    expect(wrap("Budget")).not.toHaveClass("animate-tab-pop");
    for (const link of within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link")) expect(link).toHaveClass("tab-press");
  });

  it("does none of the motion with reduced motion (MX7)", () => {
    const { rerender } = render(<BottomNav />);
    pathname = "/settings";
    rerender(<BottomNav />);
    // The pop is a Tailwind animation, switched off by motion-reduce; the slide and the press are
    // utilities whose reduced-motion branch is checked in tokens.test.ts.
    expect(screen.getByRole("link", { name: "Settings" }).querySelector("[data-tab-icon]")).toHaveClass("motion-reduce:animate-none");
  });

  it("takes the selected path from `path` when given (the design gallery switches tabs in place)", () => {
    pathname = "/design";
    const { rerender } = render(<BottomNav inline path="/expenses" />);
    expect(screen.getByRole("link", { name: "Expenses" })).toHaveAttribute("aria-current", "page");
    rerender(<BottomNav inline path="/settings" />);
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Settings" }).querySelector("[data-tab-icon]")).toHaveClass("animate-tab-pop");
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
