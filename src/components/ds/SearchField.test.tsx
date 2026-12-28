import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SearchField } from "./SearchField";

describe("SearchField (B5)", () => {
  it("is a 44 white pill with the Field border, a search icon and the hint in Ink 3", () => {
    const onChange = vi.fn();
    render(<SearchField label="Search expenses" value="" onChange={onChange} />);
    const box = screen.getByRole("searchbox", { name: "Search expenses" });
    expect(box).toHaveAttribute("placeholder", "Search expenses");
    const wrap = box.closest("label")!;
    expect(wrap).toHaveClass("h-input", "rounded-pill", "border", "border-border-field", "bg-card");
    expect(wrap.querySelector("svg")).not.toBeNull();
    fireEvent.change(box, { target: { value: "spot" } });
    expect(onChange).toHaveBeenCalledWith("spot");
  });
});
