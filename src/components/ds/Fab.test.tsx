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

  it("on the desktop rail (`rail`) it becomes a full-width brand button with its words showing", () => {
    render(<Fab label="Add expense" onClick={() => {}} rail />);
    const b = screen.getByRole("button", { name: "Add expense" });
    expect(b).toHaveClass("md:h-11", "md:w-full", "md:bg-accent", "md:bg-none");
    expect(screen.getByText("Add expense")).toHaveClass("sr-only", "md:not-sr-only");
  });

  it("`active` marks it while its screen is open (adding an expense) and dims it a touch", () => {
    const { rerender } = render(<Fab label="Add expense" onClick={() => {}} />);
    expect(screen.getByRole("button")).not.toHaveAttribute("data-active");
    rerender(<Fab label="Add expense" onClick={() => {}} active />);
    expect(screen.getByRole("button")).toHaveAttribute("data-active");
    expect(screen.getByRole("button")).toHaveClass("brightness-90");
  });

  it("shrinks to 92% while pressed (R142), none with reduced motion", () => {
    render(<Fab label="Add expense" onClick={() => {}} />);
    expect(screen.getByRole("button")).toHaveClass("fab-press");
  });
});
