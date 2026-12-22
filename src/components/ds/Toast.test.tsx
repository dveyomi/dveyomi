import { readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import { Toast } from "./Toast";
import { setScreenReader } from "./toastTurn";
import { has44Target } from "./testing";

const globals = readFileSync(path.join(import.meta.dirname, "../../app/globals.css"), "utf8");
const tokens = readFileSync(path.join(import.meta.dirname, "../../design/tokens.css"), "utf8");
const block = (css: string, start: string) => {
  const at = css.indexOf(start);
  return at === -1 ? "" : css.slice(at, css.indexOf("\n}", at));
};
const keyframes = (name: string) => {
  const m = globals.match(new RegExp(`@keyframes ${name}\\s*{([\\s\\S]*?)\\n\\s*}`));
  return m?.[1] ?? "";
};

function reducedMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: on && query === "(prefers-reduced-motion: reduce)",
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

beforeEach(() => {
  vi.useFakeTimers();
  reducedMotion(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setScreenReader(false);
});

const status = () => screen.queryByRole("status");

describe("Toast (TS2): the look", () => {
  it("is role=status, the Ink surface, radius 16, white text, 56 tall, the toast shadow", () => {
    render(<Toast message="We’ll email your data to you" />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveClass("bg-inverse", "text-accent-ink", "rounded-md", "min-h-14", "shadow-toast");
    expect(toast).toHaveTextContent("We’ll email your data to you");
  });

  it("puts the check, drawn from M4 12l5 5L20 6, in a brand circle before the words", () => {
    render(<Toast message="Moved £12.40 to Eating out" />);
    const circle = screen.getByRole("status").querySelector("[data-check]")!;
    expect(circle).toHaveClass("size-6", "rounded-pill", "bg-accent");
    expect(circle).toHaveAttribute("aria-hidden", "true");
    const tick = circle.querySelector("path")!;
    expect(tick).toHaveAttribute("d", "M4 12l5 5L20 6");
    expect(tick).toHaveClass("check-draw");
  });

  it("title 15/500, second line 13 in the soft inverse ink", () => {
    render(<Toast message="6 expenses saved · £94.84" subline="They’re in Recent, dated Sat 12 Dec" onUndo={() => {}} />);
    expect(screen.getByText("6 expenses saved · £94.84")).toHaveClass("text-row", "font-medium");
    expect(screen.getByText("They’re in Recent, dated Sat 12 Dec")).toHaveClass("text-caption", "text-inverse-soft");
  });

  it("can make the end of the title bold: \"Flights cost £100 less, so **£100 went to spending money.**\" (H1-13)", () => {
    render(<Toast message="Flights cost £100 less, so £100 went to spending money." bold="£100 went to spending money." />);
    const b = screen.getByText("£100 went to spending money.");
    expect(b.tagName).toBe("B");
    expect(b).toHaveClass("font-semibold");
    expect(screen.getByRole("status")).toHaveTextContent("Flights cost £100 less, so £100 went to spending money.");
  });

  it("Undo is accent-inverse (R131's periwinkle, checked in tokens.test), 15/600, with a 44 target, and calls onUndo", () => {
    const onUndo = vi.fn();
    render(<Toast message="Moved £12.40 to Eating out" onUndo={onUndo} />);
    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo).toHaveClass("text-accent-inverse", "text-row", "font-semibold");
    expect(has44Target(undo)).toBe(true);
    fireEvent.click(undo);
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it("says Undo in Chinese too", () => {
    render(
      <I18nProvider locale="zh-TW" currency="GBP">
        <Toast message="已儲存" onUndo={() => {}} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: "復原" })).toBeInTheDocument();
  });

  it("shows the time-left line only with Undo", () => {
    const { rerender } = render(<Toast key="a" message="Saved" onUndo={() => {}} />);
    expect(screen.getByRole("status").querySelector("[data-time-left]")).not.toBeNull();
    rerender(<Toast key="b" message="Saved" />);
    expect(screen.getByRole("status").querySelector("[data-time-left]")).toBeNull();
  });

  it("sits 100 above the bottom with the nav, 24 without, or in the flow", () => {
    const { rerender } = render(<Toast message="Saved" />);
    expect(screen.getByRole("status")).toHaveClass("fixed", "bottom-toast-nav");
    rerender(<Toast message="Saved" position="bottom" />);
    expect(screen.getByRole("status")).toHaveClass("fixed", "bottom-toast");
    rerender(<Toast message="Saved" position="inline" />);
    expect(screen.getByRole("status")).not.toHaveClass("fixed");
    expect(tokens).toMatch(/--offset-toast-nav: 100px;/);
    expect(tokens).toMatch(/--offset-toast: 24px;/);
  });
});

describe("Toast (R131): how long it stays", () => {
  it("goes after 4 s without an action, and says so with onClose", () => {
    const onClose = vi.fn();
    render(<Toast message="We’ll email your data to you" onClose={onClose} />);
    act(() => vi.advanceTimersByTime(3_999));
    expect(status()).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(status()).toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByText("We’ll email your data to you")).toBeNull();
  });

  it("stays 8 s with Undo", () => {
    render(<Toast message="Moved £12.40 to Eating out" onUndo={() => {}} />);
    act(() => vi.advanceTimersByTime(7_999));
    expect(status()).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(status()).toBeNull();
  });

  it("pauses while pressed, and the line stops with it", () => {
    render(<Toast message="Moved £12.40 to Eating out" onUndo={() => {}} />);
    act(() => vi.advanceTimersByTime(5_000));
    const toast = screen.getByRole("status");
    fireEvent.pointerDown(toast, { clientY: 100, pointerId: 1 });
    expect(toast).toHaveAttribute("data-paused");
    expect(block(globals, "@utility toast-line {")).toMatch(/\[data-paused\] &\s*{\s*animation-play-state: paused;/);
    act(() => vi.advanceTimersByTime(20_000));
    expect(status()).not.toBeNull();
    fireEvent.pointerUp(toast, { clientY: 100, pointerId: 1 });
    act(() => vi.advanceTimersByTime(2_999));
    expect(status()).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(status()).toBeNull();
  });

  it("Undo closes it", () => {
    render(<Toast message="Moved £12.40 to Eating out" onUndo={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(status()).toBeNull();
  });

  it("dragging it down past 40 closes it; a short drag springs back and keeps it", () => {
    render(<Toast message="Moved £12.40 to Eating out" onUndo={() => {}} />);
    const toast = screen.getByRole("status");
    fireEvent.pointerDown(toast, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(toast, { clientY: 120, pointerId: 1 });
    fireEvent.pointerUp(toast, { clientY: 120, pointerId: 1 });
    expect(status()).not.toBeNull();
    fireEvent.pointerDown(toast, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(toast, { clientY: 160, pointerId: 1 });
    fireEvent.pointerUp(toast, { clientY: 160, pointerId: 1 });
    expect(status()).toBeNull();
  });

  it("with a screen reader on, a toast with Undo stays until closed", () => {
    setScreenReader(true);
    render(<Toast message="Moved £12.40 to Eating out" onUndo={() => {}} />);
    act(() => vi.advanceTimersByTime(60_000));
    expect(status()).not.toBeNull();
    expect(screen.getByRole("status").querySelector("[data-time-left]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(status()).toBeNull();
  });

  it("with a screen reader on, a toast without Undo still goes after 4 s", () => {
    setScreenReader(true);
    render(<Toast message="We’ll email your data to you" />);
    act(() => vi.advanceTimersByTime(4_000));
    expect(status()).toBeNull();
  });

  it("reaching Undo without a pointer (keyboard or a screen reader) keeps it, and later ones, open", () => {
    const { rerender } = render(<Toast key="a" message="Moved £12.40 to Eating out" onUndo={() => {}} />);
    act(() => screen.getByRole("button", { name: "Undo" }).focus());
    act(() => vi.advanceTimersByTime(60_000));
    expect(status()).not.toBeNull();
    rerender(<Toast key="b" message="Grocery removed from this budget" onUndo={() => {}} />);
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole("status")).toHaveTextContent("Grocery removed from this budget");
  });

  it("Escape closes it", () => {
    render(<Toast message="Moved £12.40 to Eating out" onUndo={() => {}} />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Undo" }), { key: "Escape" });
    expect(status()).toBeNull();
  });
});

describe("Toast: where focus goes after Undo (keyboard or screen reader)", () => {
  it("back to where it was before it came to the toast", () => {
    render(
      <>
        <button type="button">Yes, add it</button>
        <Toast message="Netflix is now a recurring payment" onUndo={() => {}} />
      </>,
    );
    act(() => screen.getByRole("button", { name: "Yes, add it" }).focus());
    act(() => screen.getByRole("button", { name: "Undo" }).focus());
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("button", { name: "Yes, add it" })).toHaveFocus();
  });

  it("to the screen's main content when where it was has gone", () => {
    render(
      <main>
        <h1>Expenses</h1>
        <Toast message="Netflix is now a recurring payment" onUndo={() => {}} />
      </main>,
    );
    act(() => screen.getByRole("button", { name: "Undo" }).focus());
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("main")).toHaveFocus();
    expect(document.body).not.toHaveFocus();
  });

  it("Escape does the same", () => {
    render(
      <>
        <button type="button">Yes, add it</button>
        <Toast message="Netflix is now a recurring payment" onUndo={() => {}} />
      </>,
    );
    act(() => screen.getByRole("button", { name: "Yes, add it" }).focus());
    act(() => screen.getByRole("button", { name: "Undo" }).focus());
    fireEvent.keyDown(screen.getByRole("button", { name: "Undo" }), { key: "Escape" });
    expect(screen.getByRole("button", { name: "Yes, add it" })).toHaveFocus();
  });

  it("a screen's own onUndo can put focus somewhere better (C9: the amount)", () => {
    render(
      <>
        <input aria-label="Amount" />
        <button type="button">Before</button>
        <Toast message="Saved" onUndo={() => screen.getByLabelText("Amount").focus()} />
      </>,
    );
    act(() => screen.getByRole("button", { name: "Before" }).focus());
    act(() => screen.getByRole("button", { name: "Undo" }).focus());
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByLabelText("Amount")).toHaveFocus();
  });
});

describe("Toast: one at a time", () => {
  it("a new toast replaces the old one, wherever it is on the page", () => {
    render(<Toast message="Netflix is now a recurring payment" onUndo={() => {}} />);
    render(<Toast message="6 expenses saved · £94.84" onUndo={() => {}} />);
    const shown = screen.getAllByRole("status");
    expect(shown).toHaveLength(1);
    expect(shown[0]).toHaveTextContent("6 expenses saved · £94.84");
  });

  it("the old one is gone for good once replaced, even when the new one goes too", () => {
    render(<Toast message="Netflix is now a recurring payment" onUndo={() => {}} />);
    const second = render(<Toast message="6 expenses saved · £94.84" onUndo={() => {}} />);
    second.unmount();
    expect(status()).toBeNull();
  });
});

describe("Toast: a screen kept by Activity (cacheComponents)", () => {
  const shown = (mode: "visible" | "hidden", message = "Saved") => (
    <Activity mode={mode}>
      <Toast message={message} onUndo={() => {}} />
    </Activity>
  );

  it("buzzes once per show, not again when its screen is shown again", () => {
    const vibrate = vi.fn();
    vi.stubGlobal("navigator", { ...navigator, vibrate });
    const { rerender } = render(shown("visible"));
    rerender(shown("hidden"));
    rerender(shown("visible"));
    expect(vibrate).toHaveBeenCalledOnce();
  });

  it("shown again, it doesn't take the turn from a newer toast; it has gone", () => {
    const kept = render(shown("visible", "Netflix is now a recurring payment"));
    kept.rerender(shown("hidden", "Netflix is now a recurring payment"));
    render(<Toast message="6 expenses saved · £94.84" onUndo={() => {}} />);
    kept.rerender(shown("visible", "Netflix is now a recurring payment"));
    const all = screen.getAllByRole("status");
    expect(all).toHaveLength(1);
    expect(all[0]).toHaveTextContent("6 expenses saved · £94.84");
  });

  it("shown again with no newer toast, it carries on with the time it had left", () => {
    const { rerender } = render(shown("visible"));
    act(() => vi.advanceTimersByTime(5_000));
    rerender(shown("hidden"));
    act(() => vi.advanceTimersByTime(60_000));
    rerender(shown("visible"));
    act(() => vi.advanceTimersByTime(2_999));
    expect(status()).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(status()).toBeNull();
  });
});

describe("Toast (TS3): motion", () => {
  it("springs in and sinks out; with reduced motion it only fades", () => {
    render(<Toast message="Saved" onUndo={() => {}} />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveClass("motion-safe:animate-toast-in", "motion-reduce:animate-toast-fade-in");
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    expect(toast).toHaveClass("motion-safe:animate-toast-out", "motion-reduce:animate-toast-fade-out");
  });

  it("the way in is 320 ms cubic-bezier(.34,1.3,.64,1) from 72 px below at .96; the way out 180 ms, 12 px down", () => {
    expect(tokens).toMatch(/--motion-toast-in: 320ms;/);
    expect(tokens).toMatch(/--ease-toast-in: cubic-bezier\(0\.34, 1\.3, 0\.64, 1\);/);
    expect(tokens).toMatch(/--offset-toast-in: 72px;/);
    expect(tokens).toMatch(/--scale-toast-in: 0\.96;/);
    expect(tokens).toMatch(/--motion-toast-out: 180ms;/);
    expect(tokens).toMatch(/--offset-toast-out: 12px;/);
    expect(tokens).toMatch(/--motion-toast-fade: 150ms;/);
    expect(keyframes("toast-in")).toMatch(/translateY\(var\(--offset-toast-in\)\) scale\(var\(--scale-toast-in\)\)/);
    expect(keyframes("toast-out")).toMatch(/var\(--offset-toast-out\)/);
  });

  it("reduced motion moves nothing: the fades, the drag and the check use no transform (the time-left line still runs down, as TS3 does)", () => {
    expect(keyframes("toast-fade-in")).not.toMatch(/transform/);
    expect(keyframes("toast-fade-in")).toMatch(/opacity/);
    expect(keyframes("toast-fade-out")).not.toMatch(/transform/);
    expect(block(globals, "@utility check-draw {")).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{[^}]*animation: none/);
    // TS3's prototype keeps the line running with reduced motion: it says how long Undo lasts.
    expect(block(globals, "@utility toast-line {")).not.toMatch(/prefers-reduced-motion/);

    reducedMotion(true);
    render(<Toast message="Saved" onUndo={() => {}} />);
    const toast = screen.getByRole("status");
    fireEvent.pointerDown(toast, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(toast, { clientY: 130, pointerId: 1 });
    expect(toast.style.transform).toBe("");
    expect(toast.style.getPropertyValue("--toast-dy")).toBe("");
  });

  it("follows the finger down while dragged", () => {
    render(<Toast message="Saved" onUndo={() => {}} />);
    const toast = screen.getByRole("status");
    fireEvent.pointerDown(toast, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(toast, { clientY: 130, pointerId: 1 });
    expect(toast.style.getPropertyValue("--toast-dy")).toBe("30px");
    expect(toast).toHaveClass("translate-y-(--toast-dy)");
  });

  it("gives a light haptic tap as it appears", () => {
    const vibrate = vi.fn();
    vi.stubGlobal("navigator", { ...navigator, vibrate });
    render(<Toast message="Saved" />);
    expect(vibrate).toHaveBeenCalledWith(10);
  });
});
