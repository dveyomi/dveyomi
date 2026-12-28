import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), back: vi.fn() }) }));

import { BudgetLoading } from "./BudgetLoading";

describe("BudgetLoading (SL2)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("draws each category row as the board does: two lines beside the circle, the amount centred, the bar under them", () => {
    const { container } = render(<BudgetLoading />);
    act(() => vi.advanceTimersByTime(400));
    const rows = container.querySelectorAll("[data-skeleton-row]");
    expect(rows).toHaveLength(7);
    const row = rows[0];
    expect(row).toHaveClass("py-3");
    const top = row.firstElementChild!;
    expect(top).toHaveClass("flex", "items-center", "gap-3");
    const [circle, lines, amount] = Array.from(top.children);
    expect(circle).toHaveClass("size-icon-circle");
    expect(lines.children).toHaveLength(2);
    expect(lines.children[0]).toHaveClass("h-3.5");
    expect(lines.children[1]).toHaveClass("h-3");
    expect(amount).toHaveClass("w-16", "h-3.5");
    const bar = row.lastElementChild!;
    expect(bar).toHaveClass("mt-2", "pl-13");
    expect(bar.firstElementChild).toHaveClass("h-bar-row", "rounded-pill");
  });
});
