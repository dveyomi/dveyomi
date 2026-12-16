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

  it("checked is a filled brand ring", () => {
    render(<Radio name="where" value="next" label="Next budget" checked onChange={() => {}} />);
    const input = screen.getByRole("radio", { name: "Next budget" });
    expect(input).toBeChecked();
    expect(ring(input)).toHaveClass("bg-accent");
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
});
