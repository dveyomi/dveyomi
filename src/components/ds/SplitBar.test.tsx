import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SplitBar } from "./SplitBar";

describe("SplitBar (How you paid)", () => {
  it("is an 8 bar of two parts with a 2 gap, brand for the first and brand 2 for the rest; hidden from screen readers", () => {
    const { container } = render(<SplitBar firstPercent={72} />);
    const bar = container.firstElementChild!;
    expect(bar).toHaveClass("h-bar", "gap-0.5", "rounded-pill");
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar.children[0]).toHaveClass("bg-accent");
    expect(bar.children[0]).toHaveStyle({ width: "72%" });
    expect(bar.children[1]).toHaveClass("bg-accent-2");
  });
  it("all one way is one part", () => {
    const { container } = render(<SplitBar firstPercent={100} />);
    expect(container.firstElementChild!.children).toHaveLength(1);
  });
});
