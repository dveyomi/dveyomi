import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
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

describe("AmountHero focus (B10, C10, E7, E8)", () => {
  it.each(["form", "detail"] as const)("always shows focus (%s): a brand line under the amount lights on focus, with or without a typing caption", (size) => {
    render(<AmountHero label="Amount" value="£10.99" onChange={() => {}} size={size} caption="Every month" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveClass("peer");
    const line = input.parentElement!.querySelector("[data-focus-line]")!;
    expect(line).toHaveAttribute("aria-hidden", "true");
    // At rest the line is invisible, as on the boards; on focus it is brand (focus is never colour of text alone).
    expect(line).toHaveClass("bg-transparent", "peer-focus:bg-accent");
    // It takes no room, so the boards' spacing doesn't move.
    expect(line).toHaveClass("h-0.5", "-mb-0.5");
    expect(input.nextElementSibling).toBe(line);
  });
});

describe("AmountHero currency symbol (B10, C3)", () => {
  it("shows the home currency's symbol before the amount, and hands back only the number", () => {
    const onChange = vi.fn();
    render(<AmountHero label="Amount" value="12.50" onChange={onChange} size="form" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveValue("£12.50");
    fireEvent.change(input, { target: { value: "£12.505" } });
    expect(onChange).toHaveBeenLastCalledWith("12.505");
    fireEvent.change(input, { target: { value: "£" } });
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("never doubles a symbol already in the value, and is empty (placeholder) with no amount", () => {
    const { rerender } = render(<AmountHero label="Amount" value="£150.00" onChange={() => {}} size="detail" />);
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue("£150.00");
    rerender(<AmountHero label="Amount" value="" onChange={() => {}} size="form" placeholder="£0" />);
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue("");
  });

  it("a digit typed before the symbol never doubles it: the caller gets the number, the field one symbol", () => {
    const onChange = vi.fn();
    const { rerender } = render(<AmountHero label="Amount" value="12.50" onChange={onChange} size="form" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    // The caret was before "£12.50" and 5 was typed.
    fireEvent.change(input, { target: { value: "5£12.50" } });
    expect(onChange).toHaveBeenLastCalledWith("512.50");
    // A caller that kept what it was given still shows one symbol.
    rerender(<AmountHero label="Amount" value="5£12.50" onChange={onChange} size="form" />);
    expect(input).toHaveValue("£512.50");
    // Pasted text with its own symbol, or another currency's.
    // (Its thousands separators go too: the field groups the number itself.)
    fireEvent.change(input, { target: { value: "£ £1,250.00" } });
    expect(onChange).toHaveBeenLastCalledWith("1250.00");
    rerender(
      <AmountHero label="Amount" value="35" onChange={onChange} size="form" symbol="NT$" />,
    );
    fireEvent.change(input, { target: { value: "1NT$35" } });
    expect(onChange).toHaveBeenLastCalledWith("135");
  });

  it("in NT$ as a home currency, and for cash in another currency (`symbol`)", () => {
    const onChange = vi.fn();
    const { unmount } = render(
      <I18nProvider locale="zh-TW" currency="TWD">
        <AmountHero label="Amount" value="350" onChange={onChange} size="form" />
      </I18nProvider>,
    );
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveValue("NT$350");
    fireEvent.change(input, { target: { value: "NT$3500" } });
    expect(onChange).toHaveBeenLastCalledWith("3500");
    unmount();
    render(<AmountHero label="Amount" value="35" onChange={() => {}} size="form" symbol="NT$" />);
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue("NT$35");
  });

  it("can be disabled", () => {
    render(<AmountHero label="Amount" value="12" onChange={() => {}} size="form" disabled />);
    expect(screen.getByRole("textbox", { name: "Amount" })).toBeDisabled();
  });
});

describe("AmountHero groups thousands as the boards do (H1-10, H1-13)", () => {
  it("shows £2,000 while typed, and hands back the plain number", () => {
    const onChange = vi.fn();
    const { rerender } = render(<AmountHero label="Amount" value="2000" onChange={onChange} size="form" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveValue("£2,000");
    fireEvent.change(input, { target: { value: "£2,0005" } });
    expect(onChange).toHaveBeenLastCalledWith("20005");
    rerender(<AmountHero label="Amount" value="1234567.5" onChange={onChange} size="form" />);
    expect(input).toHaveValue("£1,234,567.5");
    rerender(<AmountHero label="Amount" value="999" onChange={onChange} size="form" />);
    expect(input).toHaveValue("£999");
  });

  it("in Chinese and NT$: NT$1,000,000", () => {
    const onChange = vi.fn();
    render(
      <I18nProvider locale="zh-TW" currency="TWD">
        <AmountHero label="金額" value="1000000" onChange={onChange} size="form" />
      </I18nProvider>,
    );
    const input = screen.getByRole("textbox", { name: "金額" });
    expect(input).toHaveValue("NT$1,000,000");
    fireEvent.change(input, { target: { value: "NT$1,000,0000" } });
    expect(onChange).toHaveBeenLastCalledWith("10000000");
  });
});
