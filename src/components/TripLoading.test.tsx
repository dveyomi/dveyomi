import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), back: vi.fn() }) }));

import { TripLoading } from "./TripLoading";

describe("TripLoading (SL3)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("keeps Back and the Summary / Expenses tabs real; draws the spending card, two small cards and a list card after the delay", () => {
    const { container } = render(<TripLoading />);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/expenses/trips");
    expect(screen.getByRole("radio", { name: "Summary" })).toBeChecked();
    act(() => vi.advanceTimersByTime(400));
    expect(container.querySelectorAll("[data-skeleton-card]")).toHaveLength(4);
    expect(container.querySelectorAll("[data-skeleton-card] [data-skeleton-row]")).toHaveLength(3);
  });
});
