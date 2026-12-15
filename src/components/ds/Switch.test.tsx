import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";
import { has44Target } from "./testing";

describe("Switch", () => {
  it("is a 51×31 switch, brand when on", () => {
    render(<Switch label="Repeat" checked onChange={() => {}} />);
    const sw = screen.getByRole("switch", { name: "Repeat" });
    expect(sw).toHaveAttribute("aria-checked", "true");
    expect(sw).toHaveClass("w-switch-width", "h-switch-height", "rounded-pill", "bg-accent");
  });

  it("is grey when off and reports the new value on click", () => {
    const onChange = vi.fn();
    render(<Switch label="Repeat" checked={false} onChange={onChange} />);
    const sw = screen.getByRole("switch", { name: "Repeat" });
    expect(sw).toHaveClass("bg-border-field");
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("is a keyboard-reachable button with a 44 target", () => {
    render(<Switch label="Repeat" checked={false} onChange={() => {}} />);
    const sw = screen.getByRole("switch", { name: "Repeat" });
    expect(sw.tagName).toBe("BUTTON");
    expect(has44Target(sw)).toBe(true);
  });
});
