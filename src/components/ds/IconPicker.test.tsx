import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ColourSwatches } from "./ColourSwatches";
import { IconPicker } from "./IconPicker";

const props = {
  colour: 6 as const,
  icons: ["paw", "cart", "utensils"] as const,
  hint: "Picked from the name. Tap to change.",
  changeLabel: "Change icon",
  title: "Choose an icon",
  sheetHint: "We picked one from the name. Tap another to change it.",
};

describe("IconPicker", () => {
  it("shows '?' until there is an icon, then the icon in its colour", () => {
    const { rerender, container } = render(<IconPicker {...props} icon={null} onPick={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Change icon" })).toHaveTextContent("?");
    rerender(<IconPicker {...props} icon="paw" onPick={vi.fn()} />);
    expect(container.querySelector("[data-icon=paw]")).toHaveClass("bg-cat-tint-6", "text-chart-6");
    expect(screen.getByText("Picked from the name. Tap to change.")).toBeInTheDocument();
  });

  it("opens 'Choose an icon' with Done, the picked one checked; picking calls onPick", () => {
    const onPick = vi.fn();
    render(<IconPicker {...props} icon="paw" onPick={onPick} />);
    fireEvent.click(screen.getByRole("button", { name: "Change icon" }));
    const sheet = screen.getByRole("dialog", { name: "Choose an icon" });
    expect(within(sheet).getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(within(sheet).getByRole("radio", { name: "paw" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("radio", { name: "cart" }));
    expect(onPick).toHaveBeenCalledWith("cart");
  });
});

describe("ColourSwatches", () => {
  const names = { 1: "Blue", 2: "Violet", 3: "Teal", 4: "Rose", 5: "Amber", 6: "Green", 7: "Coral", 8: "Slate" };
  it("offers the eight colours as radios with 44 targets, the picked one checked", () => {
    const onChange = vi.fn();
    render(<ColourSwatches label="Colour" value={6} onChange={onChange} names={names} />);
    expect(screen.getAllByRole("radio")).toHaveLength(8);
    expect(screen.getByRole("radio", { name: "Green" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Blue" }).closest("label")).toHaveClass("size-icon-button");
    fireEvent.click(screen.getByRole("radio", { name: "Blue" }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it("draws the picked one's check in --chart-ink: white on light's deep colours, dark on dark's light ones (Task 13)", () => {
    const { container } = render(<ColourSwatches label="Colour" value={3} onChange={() => {}} names={names} />);
    const picked = container.querySelector("[data-swatch]:has(svg)");
    expect(picked).toHaveClass("bg-chart-3", "text-chart-ink");
  });
});
