import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PeriodPicker } from "./PeriodPicker";

const props = {
  title: "24 Nov – 23 Dec",
  sheetTitle: "Show spending for",
  prev: { href: "/expenses?month=2026-10", label: "Previous period" },
  next: { href: null, label: "Next period" },
  groups: [
    {
      label: "Budget periods",
      items: [
        { name: "This budget", detail: "24 Nov – 23 Dec", href: "/expenses", current: true },
        { name: "Last budget", detail: "24 Oct – 23 Nov", href: "/expenses?month=2026-10", current: false },
      ],
    },
    { label: "Calendar months", items: [{ name: "December 2026", detail: "This month", href: "/expenses?range=month", current: false }] },
  ],
};

function renderIt() {
  return render(<PeriodPicker {...props} />);
}

describe("PeriodPicker (B1, B6, B9)", () => {
  it("steps back by link, can't step past the latest, and the title is a 44 pill with a chevron", () => {
    renderIt();
    expect(screen.getByRole("link", { name: "Previous period" })).toHaveAttribute("href", "/expenses?month=2026-10");
    expect(screen.getByRole("button", { name: "Next period" })).toBeDisabled();
    const title = screen.getByRole("button", { name: /24 Nov – 23 Dec/ });
    expect(title).toHaveClass("h-icon-button", "rounded-pill", "border", "border-border-control", "bg-bg", "text-row", "font-semibold");
    expect(title).toHaveAttribute("aria-haspopup", "dialog");
  });

  it("opens 'Show spending for' with groups of radio links, the current one marked, and no Done", () => {
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: /24 Nov – 23 Dec/ }));
    const sheet = screen.getByRole("dialog", { name: "Show spending for" });
    expect(within(sheet).getByText("Budget periods")).toBeInTheDocument();
    expect(within(sheet).getByText("Calendar months")).toBeInTheDocument();
    const current = within(sheet).getByRole("link", { name: /This budget/ });
    expect(current).toHaveAttribute("aria-current", "true");
    expect(within(sheet).getByRole("link", { name: /Last budget/ })).not.toHaveAttribute("aria-current");
    expect(within(sheet).queryByRole("button", { name: "Done" })).toBeNull();
  });

  it("closes when a period is picked", () => {
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: /24 Nov – 23 Dec/ }));
    fireEvent.click(screen.getByRole("link", { name: /December 2026/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
