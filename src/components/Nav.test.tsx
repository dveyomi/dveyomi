import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isFocusedRoute, Nav, NavBar } from "./Nav";

let pathname = "/budget";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const nav = () => screen.getByRole("navigation", { name: "Main" });

describe("Nav", () => {
  beforeEach(() => {
    pathname = "/budget";
  });

  it("renders Expenses, Budget, Settings, then +, in DOM (and so focus) order", () => {
    render(<Nav />);
    const links = within(nav()).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Expenses", "Budget", "Settings"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/expenses", "/budget", "/settings"]);
    expect(within(nav()).getByRole("button", { name: "Add expense" })).toBeInTheDocument();
  });

  it("during a trip, the + menu adds to the trip", () => {
    render(<Nav trip="Taiwan" />);
    fireEvent.click(within(nav()).getByRole("button", { name: "Add expense" }));
    const menu = screen.getByRole("group", { name: "Add" });
    expect(within(menu).getByRole("link", { name: "Add to Taiwan trip" })).toHaveAttribute("href", "/expenses/new");
    expect(within(menu).queryByRole("link", { name: "Add manually" })).not.toBeInTheDocument();
  });

  it("uses no CSS order utilities, so visual order is DOM order", () => {
    render(<Nav />);
    expect(nav().innerHTML).not.toMatch(/(?:^|[\s"])(?:md:)?-?order-/);
  });

  it("the + opens Add by voice (nearest the thumb) and Add manually; tapping + again closes them", () => {
    render(<Nav />);
    const plus = within(nav()).getByRole("button", { name: "Add expense" });
    expect(plus).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(plus);
    expect(plus).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("group", { name: "Add" });
    expect(within(menu).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Import from a file", "/settings/import"],
      ["Add manually", "/expenses/new"],
      ["Add by voice", "/expenses/voice"],
    ]);
    fireEvent.click(plus);
    expect(screen.queryByRole("group", { name: "Add" })).toBeNull();
  });

  it("Escape closes the + menu and focus returns to +", () => {
    render(<Nav />);
    const plus = within(nav()).getByRole("button", { name: "Add expense" });
    fireEvent.click(plus);
    fireEvent.keyDown(screen.getByRole("link", { name: "Add manually" }), { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Add" })).toBeNull();
    expect(plus).toHaveFocus();
  });

  it("the + button is the brand gradient with white text", () => {
    render(<Nav />);
    expect(within(nav()).getByRole("button", { name: "Add expense" })).toHaveClass(
      "bg-linear-145",
      "from-fab-from",
      "via-fab-via",
      "to-fab-to",
      "text-accent-ink",
    );
  });

  it("marks only the current tab with aria-current", () => {
    pathname = "/settings";
    render(<Nav />);
    const current = within(nav())
      .getAllByRole("link")
      .filter((a) => a.getAttribute("aria-current") === "page");
    expect(current.map((a) => a.textContent)).toEqual(["Settings"]);
  });

  it("marks a tab current on its sub-pages", () => {
    pathname = "/expenses/2026-11";
    render(<Nav />);
    expect(within(nav()).getByRole("link", { name: "Expenses" })).toHaveAttribute("aria-current", "page");
  });

  it("on /expenses/new marks the + link, not the Expenses tab", () => {
    pathname = "/expenses/new";
    render(<Nav />);
    expect(within(nav()).getByRole("button", { name: "Add expense" })).toHaveAttribute("data-active");
    expect(within(nav()).getByRole("link", { name: "Expenses" })).not.toHaveAttribute("aria-current");
  });

  it("NavBar without a pathname (the prerender fallback) renders every link and marks none current", () => {
    render(<NavBar pathname={null} />);
    const links = within(nav()).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Expenses", "Budget", "Settings"]);
    for (const link of links) expect(link).not.toHaveAttribute("aria-current");
  });

  it.each(["/expenses/new", "/expenses/11111111-1111-4111-8111-111111111111", "/review", "/settings/import", "/settings/feedback", "/budget/categories/new", "/budget/11111111-1111-4111-8111-111111111111/edit"])(
    "on a focused screen (%s) hides the phone pill and + (the form has its own close and save), keeping the desktop rail",
    (path) => {
      pathname = path;
      render(<Nav />);
      const el = screen.getByRole("navigation", { name: "Main", hidden: true });
      expect(el).toHaveClass("hidden", "md:flex");
    },
  );

  it.each(["/expenses", "/expenses/trips", "/expenses/trips/11111111-1111-4111-8111-111111111111", "/expenses/2026-11", "/expenses/11111111-1111-4111-8111-111111111111/more", "/budget", "/budget/abc", "/settings", "/settings/imports", "/settings/feedbacks", "/reviews"])("shows the phone pill on %s", (path) => {
    pathname = path;
    render(<Nav />);
    expect(nav()).not.toHaveClass("hidden");
    expect(nav()).toHaveClass("flex");
  });
});


describe("isFocusedRoute", () => {
  it("hides the bottom bar on every full-screen form, so it never covers Save", () => {
    for (const path of ["/expenses/new", "/expenses/trips/new", "/expenses/cash/new", "/expenses/cash/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b", "/budget/categories/new", "/budget/funds/new", "/budget/funds/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b/edit", "/budget/debts/new", "/budget/debts/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b/edit", "/budget/edit", "/budget/cover", "/review", "/review/split", "/expenses/recurring/new", "/expenses/recurring/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b"])
      expect(isFocusedRoute(path), path).toBe(true);
    for (const path of ["/expenses", "/expenses/recurring", "/expenses/trips", "/expenses/cash", "/budget", "/budget/debts/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b"]) expect(isFocusedRoute(path), path).toBe(false);
  });
});
