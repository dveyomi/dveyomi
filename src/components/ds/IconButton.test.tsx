import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IconButton } from "./IconButton";

describe("IconButton", () => {
  it("is a 44 round grey button named by its label, with a Lucide icon", () => {
    const onClick = vi.fn();
    render(<IconButton icon="back" label="Back" onClick={onClick} />);
    const b = screen.getByRole("button", { name: "Back" });
    expect(b).toHaveClass("size-icon-button", "rounded-pill", "bg-card-raised", "text-text");
    expect(b.querySelector("svg.lucide")).not.toBeNull();
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is a link when given an href", () => {
    render(<IconButton icon="close" label="Close" href="/expenses" />);
    const link = screen.getByRole("link", { name: "Close" });
    expect(link).toHaveAttribute("href", "/expenses");
    expect(link).toHaveClass("size-icon-button");
  });

  it("draws back, close, more and plus", () => {
    const { container } = render(
      <>
        <IconButton icon="back" label="Back" onClick={() => {}} />
        <IconButton icon="close" label="Close" onClick={() => {}} />
        <IconButton icon="more" label="More" onClick={() => {}} />
        <IconButton icon="plus" label="Add" onClick={() => {}} />
      </>,
    );
    const classes = [...container.querySelectorAll("svg")].map((s) => s.getAttribute("class"));
    expect(classes[0]).toContain("lucide-chevron-left");
    expect(classes[1]).toContain("lucide-x");
    expect(classes[2]).toContain("lucide-ellipsis");
    expect(classes[3]).toContain("lucide-plus");
  });
});

describe("IconButton in brand (E1's +)", () => {
  it("tone brand fills it with the brand colour and white glyph, still 44 round", () => {
    render(<IconButton icon="plus" label="Add a recurring payment" href="/expenses/recurring/new" tone="brand" />);
    const link = screen.getByRole("link", { name: "Add a recurring payment" });
    expect(link).toHaveClass("size-icon-button", "rounded-pill", "bg-accent", "text-accent-ink");
    expect(link).not.toHaveClass("bg-card-raised");
  });
});
