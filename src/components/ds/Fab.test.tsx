import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Fab } from "./Fab";

describe("Fab", () => {
  it("is the 64 round + with the brand gradient, named by its label", () => {
    const onClick = vi.fn();
    render(<Fab label="Add expense" onClick={onClick} />);
    const b = screen.getByRole("button", { name: "Add expense" });
    expect(b).toHaveClass("size-fab", "rounded-pill", "bg-linear-135", "from-bar-from", "to-bar-to", "text-accent-ink");
    expect(b.querySelector("svg")?.getAttribute("class")).toContain("lucide-plus");
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
