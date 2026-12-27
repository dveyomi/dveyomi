import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { SegmentedControl } from "./SegmentedControl";
import { has44Target } from "./testing";

const options = [
  { value: "spending", label: "Spending" },
  { value: "saving", label: "Saving" },
  { value: "debts", label: "Debts" },
] as const;

function Harness({ size }: { size: "screen" | "card" }) {
  const [value, setValue] = useState<(typeof options)[number]["value"]>("spending");
  return <SegmentedControl label="Budget view" options={[...options]} value={value} onChange={setValue} size={size} />;
}

describe("SegmentedControl", () => {
  it("is 44 tall at the top of a screen and 40 inside a card, on the Fill track", () => {
    const { unmount } = render(<Harness size="screen" />);
    expect(screen.getByRole("radiogroup", { name: "Budget view" })).toHaveClass("h-segment", "bg-card-raised", "rounded-pill");
    unmount();
    render(<Harness size="card" />);
    expect(screen.getByRole("radiogroup", { name: "Budget view" })).toHaveClass("h-segment-card");
  });

  it("marks the selected option with the white pill and its shadow", () => {
    render(<Harness size="screen" />);
    const selected = screen.getByRole("radio", { name: "Spending" });
    expect(selected).toHaveAttribute("aria-checked", "true");
    expect(selected).toHaveClass("bg-pill", "shadow-pill", "font-semibold");
    expect(screen.getByRole("radio", { name: "Saving" })).toHaveClass("text-muted");
  });

  it("selects on click", () => {
    render(<Harness size="screen" />);
    fireEvent.click(screen.getByRole("radio", { name: "Debts" }));
    expect(screen.getByRole("radio", { name: "Debts" })).toHaveAttribute("aria-checked", "true");
  });

  it("has one tab stop; arrow keys move and select, wrapping", () => {
    render(<Harness size="screen" />);
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    fireEvent.keyDown(radios[0], { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "Debts" })).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Debts" }));
    fireEvent.keyDown(screen.getByRole("radio", { name: "Debts" }), { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Spending" })).toHaveAttribute("aria-checked", "true");
  });

  it("every option has a 44 target, inside a card too", () => {
    render(<Harness size="card" />);
    for (const r of screen.getAllByRole("radio")) expect(has44Target(r), r.textContent!).toBe(true);
  });

  it("an option can carry a small brand dot after its label, named for screen readers (D1w)", () => {
    render(
      <SegmentedControl
        label="Budget view"
        size="screen"
        value="spending"
        onChange={() => {}}
        options={[
          { value: "spending", label: "Spending" },
          { value: "saving", label: "Saving", dot: "£400.00 waiting to be moved" },
        ]}
      />,
    );
    const saving = screen.getByRole("radio", { name: "Saving, £400.00 waiting to be moved" });
    const dot = saving.querySelector("[data-dot]")!;
    expect(dot).toHaveAttribute("aria-hidden", "true");
    expect(dot).toHaveClass("size-2", "rounded-pill", "bg-accent", "ml-1.5", "shrink-0");
    expect(screen.getByRole("radio", { name: "Spending" }).querySelector("[data-dot]")).toBeNull();
  });
});

describe("SegmentedControl inline (Paid with, Cash-5)", () => {
  it("is 44, as wide as its words, with an icon on each, and picking one moves nothing", () => {
    render(
      <SegmentedControl
        label="Paid with"
        size="inline"
        value="card"
        onChange={() => {}}
        options={[
          { value: "card", label: "Card", icon: "credit-card" },
          { value: "cash", label: "Cash", icon: "wallet" },
        ]}
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "Paid with" });
    expect(group).toHaveClass("h-segment", "self-center");
    expect(group).not.toHaveClass("w-full");
    for (const name of ["Card", "Cash"]) {
      const option = screen.getByRole("radio", { name });
      expect(option.querySelector("svg")).not.toBeNull();
      expect(option).not.toHaveClass("flex-1");
      expect(screen.getByText(name)).toHaveClass("keep-bold-width");
      expect(has44Target(option)).toBe(true);
    }
  });
});
