import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddMenu } from "./AddMenu";

describe("AddMenu", () => {
  it("is nothing when closed", () => {
    render(<AddMenu open={false} onClose={() => {}} />);
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("stacks Import from a file, Add manually, Add by voice, top to bottom (C1, R41), over a scrim that covers the nav", () => {
    render(<AddMenu open onClose={() => {}} />);
    const menu = screen.getByRole("group", { name: "Add" });
    const links = within(menu).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Import from a file", "Add manually", "Add by voice"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/settings/import", "/expenses/new", "/expenses/voice"]);
    for (const a of links) expect(a).toHaveClass("h-picker", "rounded-pill", "bg-card", "whitespace-nowrap");
    const scrim = document.querySelector("[data-scrim]")!;
    expect(scrim).toHaveClass("fixed", "inset-0", "bg-scrim");
    expect(document.body.contains(menu)).toBe(true);
  });

  it("on a trip shows the same three, Add manually reading Add to Taiwan trip (CT1, H3-3's note, R31)", () => {
    render(<AddMenu open onClose={() => {}} trip="Taiwan" />);
    const links = within(screen.getByRole("group", { name: "Add" })).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Import from a file", "Add to Taiwan trip", "Add by voice"]);
    expect(links[1]).toHaveAttribute("href", "/expenses/new");
  });

  it("the scrim, the × and Escape close it", () => {
    const onClose = vi.fn();
    render(<AddMenu open onClose={onClose} />);
    fireEvent.click(document.querySelector("[data-scrim]")!);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  describe("widest at the top (R41, 25 Dec)", () => {
    // jsdom has no layout: give each action a width from its words, as a phone would.
    const width = (text: string) => [...text].length * ([...text].some((c) => c > "\u3000") ? 15 : 8);
    let spy: ReturnType<typeof vi.spyOn> | undefined;
    afterEach(() => spy?.mockRestore());
    const measure = () => {
      spy = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
        return this.tagName === "A" ? width(this.textContent ?? "") : 0;
      });
    };

    it("orders the actions by width, longest first, so a long trip name goes to the top", () => {
      measure();
      render(<AddMenu open onClose={() => {}} trip="Japan and Korea" />);
      const links = within(screen.getByRole("group", { name: "Add" })).getAllByRole("link");
      expect(links.map((a) => a.textContent)).toEqual(["Add to Japan and Korea trip", "Import from a file", "Add by voice"]);
    });

    it("keeps C1's order for actions of the same width", () => {
      spy = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(120);
      render(<AddMenu open onClose={() => {}} />);
      const links = within(screen.getByRole("group", { name: "Add" })).getAllByRole("link");
      expect(links.map((a) => a.textContent)).toEqual(["Import from a file", "Add manually", "Add by voice"]);
    });
  });

  describe("motion (R142, X-FAB-A)", () => {
    afterEach(() => vi.useRealTimers());

    it("the × turns in, the scrim fades in, and the actions spring up nearest first, 40 ms apart", () => {
      render(<AddMenu open onClose={() => {}} />);
      expect(screen.getByRole("button", { name: "Close" }).querySelector("svg")?.parentElement).toHaveClass("animate-fab-turn-in", "motion-reduce:animate-none");
      expect(document.querySelector("[data-scrim]")).toHaveClass("animate-fab-scrim-in", "motion-reduce:animate-none");
      const links = within(screen.getByRole("group", { name: "Add" })).getAllByRole("link");
      for (const a of links) expect(a).toHaveClass("animate-fab-item-in", "origin-right", "motion-reduce:animate-none");
      // Top to bottom: the one next to the + (the last) goes first.
      expect(links.map((a) => a.style.animationDelay)).toEqual([
        "calc(var(--stagger-fab-item) * 2)",
        "calc(var(--stagger-fab-item) * 1)",
        "calc(var(--stagger-fab-item) * 0)",
      ]);
    });

    it("on close it stays 160 ms to animate out, can't be tapped meanwhile, then goes", () => {
      vi.useFakeTimers();
      const { rerender } = render(<AddMenu open onClose={() => {}} />);
      rerender(<AddMenu open={false} onClose={() => {}} />);
      const group = screen.getByRole("group", { name: "Add" });
      expect(group).toHaveClass("pointer-events-none");
      for (const a of within(group).getAllByRole("link")) expect(a).toHaveClass("animate-fab-item-out");
      expect(document.querySelector("[data-scrim]")).toHaveClass("animate-fab-scrim-out", "pointer-events-none");
      expect(screen.getByRole("button", { name: "Close" }).querySelector("svg")?.parentElement).toHaveClass("animate-fab-turn-out");
      act(() => vi.advanceTimersByTime(159));
      expect(screen.queryByRole("group")).not.toBeNull();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("group")).toBeNull();
    });

    it("with reduced motion it closes at once", () => {
      vi.useFakeTimers();
      const mm = vi.fn().mockReturnValue({ matches: true });
      vi.stubGlobal("matchMedia", mm);
      const { rerender } = render(<AddMenu open onClose={() => {}} />);
      rerender(<AddMenu open={false} onClose={() => {}} />);
      act(() => vi.advanceTimersByTime(0));
      expect(screen.queryByRole("group")).toBeNull();
      expect(mm).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
      vi.unstubAllGlobals();
    });

    it("opening again while it closes keeps it open", () => {
      vi.useFakeTimers();
      const { rerender } = render(<AddMenu open onClose={() => {}} />);
      rerender(<AddMenu open={false} onClose={() => {}} />);
      rerender(<AddMenu open onClose={() => {}} />);
      act(() => vi.advanceTimersByTime(500));
      expect(screen.getByRole("group", { name: "Add" })).not.toHaveClass("pointer-events-none");
    });
  });
});
