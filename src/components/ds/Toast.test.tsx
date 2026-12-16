import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import { Toast } from "./Toast";
import { has44Target } from "./testing";

describe("Toast", () => {
  it("is the Ink surface, radius 16, white text, announced politely", () => {
    render(<Toast message="6 expenses saved" detail="£94.84" />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveClass("bg-inverse", "text-accent-ink", "rounded-md");
    expect(toast).toHaveTextContent("6 expenses saved · £94.84");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("with onUndo shows Undo in the inverse brand colour, which calls it", () => {
    const onUndo = vi.fn();
    render(<Toast message="£373.83 carried into your next budget" onUndo={onUndo} />);
    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo).toHaveClass("text-accent-inverse", "font-semibold");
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

  it("sits just above the nav, or 24 from the bottom with no nav", () => {
    const { rerender } = render(<Toast message="Saved" />);
    expect(screen.getByRole("status")).toHaveClass("fixed", "bottom-nav-clearance");
    rerender(<Toast message="Saved" position="bottom" />);
    expect(screen.getByRole("status")).toHaveClass("fixed", "bottom-6");
    rerender(<Toast message="Saved" position="inline" />);
    expect(screen.getByRole("status")).not.toHaveClass("fixed");
  });
});

describe("Toast with a second line (E6y, E6n)", () => {
  it("puts the subline under the message in 13, in the soft inverse ink", () => {
    render(<Toast message="Netflix is now a recurring payment" subline="£10.99 a month · next on 20 Dec" onUndo={() => {}} />);
    const sub = screen.getByText("£10.99 a month · next on 20 Dec");
    expect(sub).toHaveClass("block", "text-caption", "text-inverse-soft");
    expect(screen.getByText("Netflix is now a recurring payment")).toHaveClass("block");
  });

  it("done: a brand circle with a tick before the words (C9, B1s, H3-11s)", () => {
    render(<Toast message="6 expenses saved · £94.84" subline="They're in Recent" done position="inline" />);
    const tick = screen.getByRole("status").querySelector("[data-done]");
    expect(tick).toHaveClass("bg-accent", "text-accent-ink", "rounded-pill");
    expect(tick).toHaveAttribute("aria-hidden", "true");
  });
});
