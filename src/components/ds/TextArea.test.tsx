import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TextArea } from "./TextArea";

describe("TextArea (C11 What you spent)", () => {
  it("is a labelled multi-line field: white, Field border, radius 16, 188 tall, focused = the brand border", () => {
    const onChange = vi.fn();
    render(<TextArea label="What you spent" value="" onChange={onChange} placeholder="Tesco 34.20…" />);
    const box = screen.getByRole("textbox", { name: "What you spent" });
    expect(box.tagName).toBe("TEXTAREA");
    expect(box).toHaveClass("min-h-textarea", "rounded-md", "border", "border-border-field", "bg-card", "focus:border-accent-selected", "focus:border-selected");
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

  it("short (I5's Send feedback): 120 tall, radius 12, 16 text, named by its card's heading rather than a label over it", () => {
    render(
      <>
        <h2 id="fb">Send feedback</h2>
        <TextArea label="Send feedback" labelledBy="fb" size="short" value="" onChange={vi.fn()} placeholder="What's working, or what isn't?" />
      </>,
    );
    const box = screen.getByRole("textbox", { name: "Send feedback" });
    expect(box).toHaveClass("h-textarea-short", "rounded-field", "text-body");
    expect(box).not.toHaveClass("min-h-textarea");
    expect(screen.getAllByText("Send feedback")).toHaveLength(1);
  });

  it("a hint under it is its description, and an error takes the hint's place (Task 14 fix round 1)", () => {
    const { rerender } = render(<TextArea label="Message" value="" onChange={() => {}} hint="10 to 2,000 characters." />);
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveAccessibleDescription("10 to 2,000 characters.");
    rerender(<TextArea label="Message" value="" onChange={() => {}} hint="10 to 2,000 characters." error="Too short." />);
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveAccessibleDescription("Too short.");
    expect(screen.queryByText("10 to 2,000 characters.")).not.toBeInTheDocument();
  });
});
