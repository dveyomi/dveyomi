import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TripTag } from "./TripTag";
import { has44Target } from "./testing";

describe("TripTag", () => {
  it("Trip is a 24 sky chip with the flag, and toggles", () => {
    const onToggle = vi.fn();
    render(<TripTag where="trip" flag="🇹🇼" onToggle={onToggle} />);
    const tag = screen.getByRole("button");
    expect(tag).toHaveClass("h-chip", "bg-sky-tint", "text-sky-ink");
    expect(tag).toHaveTextContent("🇹🇼 Trip");
    expect(has44Target(tag)).toBe(true);
    fireEvent.click(tag);
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("At home is a Fill chip", () => {
    render(<TripTag where="home" onToggle={() => {}} />);
    expect(screen.getByRole("button")).toHaveClass("bg-card-raised", "text-muted");
    expect(screen.getByRole("button")).toHaveTextContent("At home");
  });

  it("a foreign amount has no toggle button", () => {
    const onToggle = vi.fn();
    render(<TripTag where="trip" flag="🇹🇼" foreignAmount="NT$35" onToggle={onToggle} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/NT\$35/)).toBeInTheDocument();
  });
});
