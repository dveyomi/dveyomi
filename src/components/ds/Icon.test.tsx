import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon, iconNames } from "./Icon";

describe("Icon", () => {
  it("draws every icon from Lucide, hidden from screen readers", () => {
    for (const name of iconNames) {
      const { container, unmount } = render(<Icon name={name} />);
      const svg = container.querySelector("svg")!;
      expect(svg.getAttribute("class"), name).toMatch(/\blucide\b/);
      expect(svg).toHaveAttribute("aria-hidden", "true");
      unmount();
    }
  });

  it("draws the ⋯ dots big enough to see, not hairline points", () => {
    const { container } = render(<Icon name="more" />);
    const svg = container.querySelector("svg")!;
    const dots = container.querySelectorAll("circle");
    expect(dots).toHaveLength(3);
    // Visible dot radius = circle radius + half the stroke.
    dots.forEach((c) => expect(Number(c.getAttribute("r")) + Number(svg.getAttribute("stroke-width")) / 2).toBeGreaterThanOrEqual(2));
  });
});

describe("feedback icons", () => {
  it("has bug and idea", () => {
    expect(iconNames).toEqual(expect.arrayContaining(["bug", "idea"]));
  });
});
