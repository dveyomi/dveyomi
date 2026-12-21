import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TextArea } from "./TextArea";

describe("TextArea (C11 What you spent)", () => {
  it("is a labelled multi-line field: white, Field border, radius 16, 188 tall, focused = the brand border", () => {
    const onChange = vi.fn();
    render(<TextArea label="What you spent" value="" onChange={onChange} placeholder="Tesco 34.20…" />);
    const box = screen.getByRole("textbox", { name: "What you spent" });
    expect(box.tagName).toBe("TEXTAREA");
    expect(box).toHaveClass("min-h-textarea", "rounded-md", "border", "border-border-field", "bg-card", "focus:border-accent-fg", "focus:border-selected");
    expect(screen.getByText("What you spent")).toBeInTheDocument();
    fireEvent.change(box, { target: { value: "Pret 6.95" } });
    expect(onChange).toHaveBeenCalledWith("Pret 6.95");
  });

  it("says what is wrong under it", () => {
    render(<TextArea label="What you spent" value="" onChange={vi.fn()} error="Say or type what you spent first." />);
    const box = screen.getByRole("textbox", { name: "What you spent" });
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveAccessibleDescription("Say or type what you spent first.");
    expect(box).toHaveClass("border-danger-fg");
  });
});
