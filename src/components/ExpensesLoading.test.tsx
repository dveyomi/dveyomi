import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), back: vi.fn() }) }));

import { ExpensesLoading } from "./ExpensesLoading";

describe("ExpensesLoading (SL1)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("keeps the real title, Trips, tabs and Recent; draws 35 day tiles and three rows after the delay", () => {
    const { container } = render(<ExpensesLoading />);
    expect(screen.getByRole("heading", { name: "Expenses", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Trips" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Calendar" })).toBeChecked();
    act(() => vi.advanceTimersByTime(400));
    expect(screen.getByRole("heading", { name: "Recent" })).toBeInTheDocument();
    const grid = container.querySelector("[data-skeleton-grid]")!;
    expect(grid.children).toHaveLength(35);
    expect(grid.children[0]).toHaveClass("h-13", "rounded-cell");
    expect(container.querySelectorAll("[data-skeleton-row]")).toHaveLength(3);
  });
});
