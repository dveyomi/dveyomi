import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FlagCircle } from "./FlagCircle";

describe("FlagCircle", () => {
  it("is the 40 page-grey circle with the flag at 20 in lists (H1-2)", () => {
    const { container } = render(<FlagCircle flag="🇹🇼" />);
    const circle = container.firstElementChild!;
    expect(circle).toHaveClass("size-icon-circle", "rounded-pill", "bg-bg", "text-title");
    expect(circle).toHaveTextContent("🇹🇼");
    expect(circle).toHaveAttribute("aria-hidden", "true");
  });

  it("is a 36 tile, radius 10, in the flag sheet (H1-4)", () => {
    const { container } = render(<FlagCircle flag="🇯🇵" size="tile" />);
    expect(container.firstElementChild).toHaveClass("size-9", "rounded-cell", "bg-card-raised");
  });

  it("shows the plane, in Ink 2, with no flag", () => {
    const { container } = render(<FlagCircle flag={null} />);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.firstElementChild).toHaveClass("text-muted");
  });

  it("on the trip banner, sits in the brand tint (H3-1)", () => {
    const { container } = render(<FlagCircle flag="🇹🇼" size="banner" />);
    expect(container.firstChild).toHaveClass("bg-accent-tint", "size-icon-circle");
  });
});
