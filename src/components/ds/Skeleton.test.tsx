import { act, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Skeleton, SkeletonGroup } from "./Skeleton";

describe("Skeleton", () => {
  it("is a Fill shape with the slow sweep, hidden from screen readers", () => {
    const { container } = render(<Skeleton shape="line" width="w-1/2" height="h-3.5" />);
    const s = container.firstElementChild!;
    expect(s).toHaveClass("bg-card-raised", "skeleton-sweep", "w-1/2", "h-3.5", "rounded-skeleton");
    expect(s).toHaveAttribute("aria-hidden", "true");
  });

  it("a circle is round and square; a block takes the radius it replaces", () => {
    const { container, rerender } = render(<Skeleton shape="circle" height="size-icon-circle" />);
    expect(container.firstElementChild).toHaveClass("rounded-pill", "size-icon-circle", "shrink-0");
    rerender(<Skeleton shape="block" height="h-picker" radius="cell" />);
    expect(container.firstElementChild).toHaveClass("rounded-cell", "w-full", "h-picker");
  });

  it("the sweep stops under prefers-reduced-motion (globals.css)", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "..", "..", "app", "globals.css"), "utf8");
    const rule = css.slice(css.indexOf("@utility skeleton-sweep"));
    expect(rule).toMatch(/prefers-reduced-motion:\s*reduce\)\s*\{[^}]*animation:\s*none/);
    expect(rule).toContain("var(--card-raised)");
  });
});

describe("SkeletonGroup", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const group = (props: { delayMs?: number; label?: string } = {}) =>
    render(
      <SkeletonGroup {...props}>
        <Skeleton shape="line" height="h-3.5" />
        <Skeleton shape="line" height="h-3" />
      </SkeletonGroup>,
    );

  it("shows nothing for the first 300 ms, then all shapes at once", () => {
    const { container } = group();
    expect(container.querySelectorAll(".skeleton-sweep")).toHaveLength(0);
    act(() => vi.advanceTimersByTime(299));
    expect(container.querySelectorAll(".skeleton-sweep")).toHaveLength(0);
    act(() => vi.advanceTimersByTime(1));
    expect(container.querySelectorAll(".skeleton-sweep")).toHaveLength(2);
  });

  it("is one aria-busy region that says Loading once", () => {
    const { container } = group({ delayMs: 0 });
    act(() => vi.advanceTimersByTime(0));
    expect(container.querySelectorAll("[aria-busy='true']")).toHaveLength(1);
    expect(screen.getAllByText("Loading")).toHaveLength(1);
  });

  it("mounts its live region empty and outside the busy region, and fills it with Loading when the shapes appear", () => {
    group();
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    expect(status.closest("[aria-busy]")).toBeNull();
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Loading");
  });

  it("takes its own label and delay", () => {
    group({ delayMs: 1000, label: "Loading expenses" });
    act(() => vi.advanceTimersByTime(999));
    expect(screen.queryByText("Loading expenses")).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText("Loading expenses")).toBeInTheDocument();
  });
});
