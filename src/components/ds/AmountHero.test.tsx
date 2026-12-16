import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AmountHero } from "./AmountHero";

describe("AmountHero (E7, E8)", () => {
  it("on a form: the 56 amount, centred, typed with the phone's keypad, with a caption under it", () => {
    const onChange = vi.fn();
    render(<AmountHero label="Amount" value="£150.00" onChange={onChange} caption="Tap to change" size="form" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveAttribute("inputmode", "decimal");
    expect(input).toHaveClass("text-amount", "font-semibold", "text-center", "tabular-nums", "bg-transparent");
    expect(input).toHaveAccessibleDescription("Tap to change");
    expect(screen.getByText("Tap to change")).toHaveClass("text-caption", "text-muted");
    fireEvent.change(input, { target: { value: "160" } });
    expect(onChange).toHaveBeenCalledWith("160");
  });

  it("on a detail screen: the 44 amount over a 14 line (Every month)", () => {
    render(<AmountHero label="Amount" value="£10.99" onChange={() => {}} caption="Every month" size="detail" />);
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveClass("text-hero");
    expect(screen.getByText("Every month")).toHaveClass("text-label", "text-muted");
  });

  it("says what is wrong in words under it", () => {
    render(<AmountHero label="Amount" value="abc" onChange={() => {}} size="form" error="Enter an amount, e.g. 12.50" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter an amount, e.g. 12.50")).toHaveClass("text-danger-fg");
  });
});

describe("AmountHero empty (E8)", () => {
  it("shows a placeholder in Ink 3 until an amount is typed", () => {
    render(<AmountHero label="Amount" value="" onChange={() => {}} size="form" placeholder="£0.00" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveAttribute("placeholder", "£0.00");
    expect(input).toHaveClass("placeholder:text-muted-2");
  });
});

describe("AmountHero while typing (C3, C9)", () => {
  it("shows focus by its brand caret and the typing caption, not a box", () => {
    render(<AmountHero label="Amount" value="" onChange={() => {}} size="form" caption="Tap to type an amount" typingCaption="Typing on your phone's number pad" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveClass("caret-accent-fg");
    expect(input).toHaveClass("outline-none");
    expect(input.className).not.toContain("focus-visible:");
    expect(input).toHaveAccessibleDescription("Tap to type an amount");
    fireEvent.focus(input);
    expect(input).toHaveAccessibleDescription("Typing on your phone's number pad");
    fireEvent.blur(input);
    expect(input).toHaveAccessibleDescription("Tap to type an amount");
  });
});
