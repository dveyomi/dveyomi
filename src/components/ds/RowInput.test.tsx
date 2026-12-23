import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RowInput } from "./RowInput";

describe("RowInput (H1-3 Name)", () => {
  it("is a 52 field box: the label on the left, the typed value on the right, and an end slot", () => {
    const onChange = vi.fn();
    render(<RowInput label="Name" value="" placeholder="Japan, Lisbon…" onChange={onChange} end={<button type="button">Choose a flag</button>} />);
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveAttribute("placeholder", "Japan, Lisbon…");
    expect(input.closest("label")).toHaveClass("min-h-picker");
    fireEvent.change(input, { target: { value: "Japan" } });
    expect(onChange).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Choose a flag" })).toBeInTheDocument();
  });

  it("says what's wrong under it, with a red border", () => {
    render(<RowInput label="Name" value="" onChange={vi.fn()} error="Give the trip a name." />);
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Give the trip a name.")).toBeInTheDocument();
  });
});
