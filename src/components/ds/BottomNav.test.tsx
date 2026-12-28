import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import { BottomNav, BottomNavBar } from "./BottomNav";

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
    const wrap = (name: string) => screen.getByRole("link", { name }).querySelector("[data-tab-pop]")!;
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
    expect(screen.getByRole("link", { name: "Settings" }).querySelector("[data-tab-pop]")).toHaveClass("motion-reduce:animate-none");
  });

  it("takes the selected path from `path` when given (the design gallery switches tabs in place)", () => {
    pathname = "/design";
    const { rerender } = render(<BottomNav inline path="/expenses" />);
    expect(screen.getByRole("link", { name: "Expenses" })).toHaveAttribute("aria-current", "page");
    rerender(<BottomNav inline path="/settings" />);
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Settings" }).querySelector("[data-tab-pop]")).toHaveClass("animate-tab-pop");
  });

  it.each([
    "/expenses/new",
    "/expenses/11111111-1111-4111-8111-111111111111",
    "/review",
    "/settings/import",
    "/settings/feedback",
    "/budget/categories/new",
    "/budget/11111111-1111-4111-8111-111111111111/edit",
  ])(
    "on a focused screen (%s) hides the phone pill and +, keeping the desktop rail (R80)",
    (path) => {
      pathname = path;
      render(<BottomNav />);
      expect(screen.getByRole("navigation", { name: "Main", hidden: true })).toHaveClass("hidden", "md:flex");
    },
  );

  it.each([
    "/expenses",
    "/expenses/trips",
    "/expenses/trips/11111111-1111-4111-8111-111111111111",
    "/expenses/recurring",
    "/expenses/2026-11",
    "/expenses/11111111-1111-4111-8111-111111111111/more",
    "/budget",
    "/budget/abc",
    "/settings",
    "/settings/imports",
    "/settings/feedbacks",
    "/reviews",
  ])("shows the phone pill on %s", (path) => {
    pathname = path;
    render(<BottomNav />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav).not.toHaveClass("hidden");
    expect(nav).toHaveClass("flex");
  });

  it("from 768 px it is the left rail: the app's name, the tabs in a column, then Add expense", () => {
    render(<BottomNav />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav).toHaveClass("md:left-0", "md:w-60", "md:flex-col", "md:bg-card");
    expect(within(nav).getByText("Personal Finance OS")).toHaveClass("hidden", "md:block");
    // The sliding pill is the phone's; on the rail the current tab carries the tint itself.
    expect(nav.querySelector("[data-tab-pill]")!.parentElement).toHaveClass("md:hidden");
    expect(screen.getByRole("link", { name: "Budget" })).toHaveClass("md:bg-accent-tint");
    expect(screen.getByRole("link", { name: "Expenses" })).not.toHaveClass("md:bg-accent-tint");
  });

  it("keeps DOM order Expenses, Budget, Settings, then +, with no CSS order utilities", () => {
    render(<BottomNav />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/expenses", "/budget", "/settings"]);
    expect(nav.innerHTML).not.toMatch(/(?:^|[\s"])(?:md:)?-?order-/);
  });

  it("marks a tab current on its sub-pages", () => {
    pathname = "/expenses/2026-11";
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: "Expenses" })).toHaveAttribute("aria-current", "page");
  });

  it("without a pathname (the prerender fallback) renders every tab and marks none current", () => {
    render(<BottomNavBar pathname={null} />);
    const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Expenses", "Budget", "Settings"]);
    for (const link of links) expect(link).not.toHaveAttribute("aria-current");
  });

  it("the squeeze and the pop are on separate elements, so a tab that has just popped still squeezes (MX7)", () => {
    const { rerender } = render(<BottomNav />);
    pathname = "/settings";
    rerender(<BottomNav />);
    const squeeze = screen.getByRole("link", { name: "Settings" }).querySelector("[data-tab-icon]")!;
    // The press shrinks [data-tab-icon]; the pop's held end (fill-mode both) is on its child, so it never wins.
    expect(squeeze).not.toHaveClass("animate-tab-pop");
    expect(squeeze.querySelector("[data-tab-pop]")).toHaveClass("animate-tab-pop", "motion-reduce:animate-none");
  });

  it("taps lightly on a tab change where the browser can (navigator.vibrate), never on the current tab", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("link", { name: "Budget" }));
    expect(vibrate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Settings" }));
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(10);
    Reflect.deleteProperty(navigator, "vibrate");
  });

  it("does nothing where there is no vibrate (iPhone Safari, desktop)", () => {
    Reflect.deleteProperty(navigator, "vibrate");
    render(<BottomNav />);
    expect(() => fireEvent.click(screen.getByRole("link", { name: "Settings" }))).not.toThrow();
  });

  it("during a trip, the + menu adds to the trip (R31, H3-3)", () => {
    render(<BottomNav trip="Taiwan" />);
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    const menu = screen.getByRole("group", { name: "Add" });
    expect(within(menu).getByRole("link", { name: "Add to Taiwan trip" })).toHaveAttribute("href", "/expenses/new");
    expect(within(menu).queryByRole("link", { name: "Add manually" })).toBeNull();
  });

  it("Escape closes the + menu and focus returns to the +", async () => {
    render(<BottomNav />);
    const plus = screen.getByRole("button", { name: "Add expense" });
    fireEvent.click(plus);
    fireEvent.keyDown(document, { key: "Escape" });
    // It stays 160 ms to animate out (R142).
    await waitFor(() => expect(screen.queryByRole("group", { name: "Add" })).toBeNull());
    expect(screen.getByRole("button", { name: "Add expense" })).toHaveFocus();
  });

  it("the + opens the add menu", () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    expect(screen.getByRole("link", { name: "Add by voice" })).toBeInTheDocument();
  });

  it.each(["/expenses/new", "/expenses/voice"])("on %s marks the +, not the Expenses tab (adding is the +'s place)", (path) => {
    pathname = path;
    render(<BottomNav />);
    expect(screen.getByRole("button", { name: "Add expense", hidden: true })).toHaveAttribute("data-active");
    // A screen reader hears it as the current place, as a tab would be.
    expect(screen.getByRole("button", { name: "Add expense", hidden: true })).toHaveAttribute("aria-current", "page");
    for (const link of within(screen.getByRole("navigation", { name: "Main", hidden: true })).getAllByRole("link", { hidden: true }))
      expect(link).not.toHaveAttribute("aria-current");
  });

  it("leaves the + unmarked off the add screens", () => {
    pathname = "/expenses";
    render(<BottomNav />);
    expect(screen.getByRole("button", { name: "Add expense" })).not.toHaveAttribute("data-active");
    expect(screen.getByRole("button", { name: "Add expense" })).not.toHaveAttribute("aria-current");
  });

  it("on the phone, tapping the + again (now ×) closes the menu and focus returns to the +", async () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    expect(screen.getByRole("group", { name: "Add" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    // It stays 160 ms to animate out (R142).
    await waitFor(() => expect(screen.queryByRole("group", { name: "Add" })).toBeNull());
    expect(screen.getByRole("button", { name: "Add expense" })).toHaveFocus();
  });

  describe("on the rail (768 px and up)", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 768px)", media: query, addEventListener() {}, removeEventListener() {} }));
      return () => vi.unstubAllGlobals();
    });

    it("opens the menu under Add expense, inside the rail, with no scrim and no 64 × button", () => {
      render(<BottomNav />);
      const add = screen.getByRole("button", { name: "Add expense" });
      fireEvent.click(add);
      const menu = screen.getByRole("group", { name: "Add" });
      expect(screen.getByRole("navigation", { name: "Main" })).toContainElement(menu);
      expect(menu).toHaveClass("top-full", "left-0");
      expect(document.querySelector("[data-scrim]")).toBeNull();
      expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
      expect(add).toHaveAttribute("aria-expanded", "true");
    });

    it("tapping Add expense again closes it", () => {
      render(<BottomNav />);
      const add = screen.getByRole("button", { name: "Add expense" });
      fireEvent.click(add);
      fireEvent.click(add);
      expect(screen.queryByRole("group", { name: "Add" })).toBeNull();
      expect(add).toHaveAttribute("aria-expanded", "false");
    });

    it("a click outside closes it; Escape closes it and focus returns to Add expense", () => {
      render(<BottomNav />);
      const add = screen.getByRole("button", { name: "Add expense" });
      fireEvent.click(add);
      fireEvent.pointerDown(document.body);
      expect(screen.queryByRole("group", { name: "Add" })).toBeNull();
      fireEvent.click(add);
      fireEvent.keyDown(document, { key: "Escape" });
      expect(screen.queryByRole("group", { name: "Add" })).toBeNull();
      expect(add).toHaveFocus();
    });
  });
});
