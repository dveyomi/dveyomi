import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExpenseRow } from "@/components/ds";
import { JustAddedFromLink } from "./JustAddedFromLink";
import { withAdded } from "@/lib/addedLink";
import { forgetAdded, markAdded } from "./ds/justAdded";

const nav = vi.hoisted(() => ({ path: "/expenses" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const Row = ({ id }: { id?: string }) => <ExpenseRow id={id} icon="utensils" colour={5} paidWith="Card" href="/x" expense={{ name: `Row ${id === A ? "A" : "B"}`, categoryName: "Eating out", amountPence: 4180 }} />;
const row = (name: string) => screen.getByRole("link", { name: new RegExp(name) });

beforeEach(() => {
  vi.useFakeTimers();
  forgetAdded();
  window.history.replaceState(null, "", "/expenses");
});
afterEach(() => vi.useRealTimers());

describe("the row you just added is tinted (R148, Motion 6B)", () => {
  it("only that one, whether the list was already there or comes after", () => {
    render(<><Row id={A} /><Row id={B} /></>);
    expect(row("Row A")).not.toHaveClass("row-added");
    act(() => markAdded([A]));
    expect(row("Row A")).toHaveClass("row-added");
    expect(row("Row B")).not.toHaveClass("row-added");
  });

  it("once: after it has faded, the next visit shows it plain", () => {
    markAdded([A]);
    const { unmount } = render(<Row id={A} />);
    expect(row("Row A")).toHaveClass("row-added");
    fireEvent(row("Row A"), new Event("animationend", { bubbles: true }));
    expect(row("Row A")).not.toHaveClass("row-added");
    unmount();
    render(<Row id={A} />);
    expect(row("Row A")).not.toHaveClass("row-added");
  });

  it("waits, tinted, until you can see the row, then fades", () => {
    let see = (_: boolean) => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { see = (isIntersecting) => cb([{ isIntersecting }]); }
      observe() {}
      disconnect() {}
    });
    markAdded([A]);
    render(<Row id={A} />);
    see(false);
    expect(row("Row A")).toHaveClass("row-added");
    expect(row("Row A")).not.toHaveAttribute("data-seen");
    see(true);
    expect(row("Row A")).toHaveAttribute("data-seen");
    vi.unstubAllGlobals();
  });

  it("half a minute later it is no longer new", () => {
    markAdded([A]);
    act(() => vi.advanceTimersByTime(30_000));
    render(<Row id={A} />);
    expect(row("Row A")).not.toHaveClass("row-added");
  });

  it("a saved expense comes back in the link, which then loses it", () => {
    window.history.replaceState(null, "", withAdded("/expenses?view=all", A));
    expect(window.location.hash).toBe(`#added-${A}`);
    render(<><JustAddedFromLink /><Row id={A} /></>);
    expect(row("Row A")).toHaveClass("row-added");
    expect(window.location.href).toMatch(/\/expenses\?view=all$/);
  });

  it("takes only its own kind of link", () => {
    window.history.replaceState(null, "", "/expenses#recent");
    render(<JustAddedFromLink />);
    expect(window.location.hash).toBe("#recent");
    expect(withAdded("/expenses#recent", A)).toBe(`/expenses#added-${A}`);
  });
});
