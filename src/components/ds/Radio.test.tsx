import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Radio } from "./Radio";
import { has44Target } from "./testing";

const ring = (input: HTMLElement) => input.nextElementSibling!;

describe("Radio", () => {
  it("unchecked is a 22 ring with the 2px Field border", () => {
    render(<Radio name="where" value="next" label="Next budget" checked={false} onChange={() => {}} />);
    const input = screen.getByRole("radio", { name: "Next budget" });
    expect(input).not.toBeChecked();
    expect(ring(input)).toHaveClass("size-radio", "rounded-pill", "border-2", "border-border-field");
  });

  it("checked is a thick ring in the Selected border colour round a card-coloured dot (I9, DK-I9)", () => {
    render(<Radio name="where" value="next" label="Next budget" checked onChange={() => {}} />);
    const input = screen.getByRole("radio", { name: "Next budget" });
    expect(input).toBeChecked();
    expect(ring(input)).toHaveClass("bg-accent-selected");
    expect(ring(input)).not.toHaveClass("border-border-field");
  });

  it("is a native radio: reachable by keyboard, reports its value, with a 44 target", () => {
    const onChange = vi.fn();
    render(<Radio name="where" value="fund" label="Emergency savings" hideLabel checked={false} onChange={onChange} />);
    const input = screen.getByRole("radio", { name: "Emergency savings" });
    expect(input.tabIndex).toBe(0);
    fireEvent.click(input);
    expect(onChange).toHaveBeenCalledWith("fund");
    expect(has44Target(input.closest("label")!)).toBe(true);
  });

  it("row look (I2's Language card): the whole 52 row is the radio, the name first, the ring at the end", () => {
    const onChange = vi.fn();
    render(
      <div>
        <Radio look="row" name="lang" value="en" label="English" checked onChange={onChange} />
        <Radio look="row" name="lang" value="zh" label="繁體中文" checked={false} onChange={onChange} />
      </div>,
    );
    const row = screen.getByText("English").closest("label")!;
    expect(row).toHaveClass("min-h-picker", "w-full", "border-b", "last:border-b-0");
    expect(row.lastElementChild).toHaveAttribute("data-radio-mark");
    fireEvent.click(screen.getByText("繁體中文"));
    expect(onChange).toHaveBeenCalledWith("zh");
  });
});
