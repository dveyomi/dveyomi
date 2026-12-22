import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "./ProgressBar";

const parts = (c: HTMLElement) => {
  const bar = c.querySelector("[data-progress]")!;
  return { bar, fill: bar.querySelector("[data-fill]")!, before: bar.querySelector("[data-before]") };
};

describe("ProgressBar", () => {
  it("is 8 in summary cards, 6 in rows, 3 on calendar cells, on the soft track", () => {
    const { container, rerender } = render(<ProgressBar valuePercent={40} size="summary" />);
    expect(parts(container).bar).toHaveClass("h-bar", "bg-track", "rounded-pill");
    rerender(<ProgressBar valuePercent={40} size="row" />);
    expect(parts(container).bar).toHaveClass("h-bar-row");
    rerender(<ProgressBar valuePercent={40} size="calendar" />);
    expect(parts(container).bar).toHaveClass("h-bar-cal");
  });

  it("default is the periwinkle gradient; amber when fast; red when over", () => {
    const { container, rerender } = render(<ProgressBar valuePercent={40} size="summary" />);
    expect(parts(container).fill).toHaveClass("from-bar-from", "to-bar-to");
    expect(parts(container).fill.getAttribute("style")).toContain("width: 40%");
    rerender(<ProgressBar valuePercent={90} size="summary" tone="fast" />);
    expect(parts(container).fill).toHaveClass("bg-warning-fg");
    rerender(<ProgressBar valuePercent={100} size="summary" tone="over" />);
    expect(parts(container).fill).toHaveClass("bg-danger-fg");
  });

  it("plain is one flat colour, the gradient's start: #4A5BD9 light, #6E7CF0 dark (D8s, DK-D8s)", () => {
    const { container } = render(<ProgressBar valuePercent={40} size="summary" tone="plain" />);
    expect(parts(container).fill).toHaveClass("bg-bar-from");
    expect(parts(container).fill).not.toHaveClass("from-bar-from");
  });

  it("clamps to 0–100", () => {
    const { container } = render(<ProgressBar valuePercent={140} size="row" />);
    expect(parts(container).fill.getAttribute("style")).toContain("width: 100%");
  });

  it("takes a category colour in rows", () => {
    const { container } = render(<ProgressBar valuePercent={40} size="row" colour={3} />);
    expect(parts(container).fill).toHaveClass("bg-chart-3");
  });

  it("two-tone shows before → after", () => {
    const { container } = render(<ProgressBar valuePercent={38} beforePercent={45} size="row" />);
    const { before } = parts(container);
    expect(before).toHaveClass("bg-accent-soft");
    expect(before!.getAttribute("style")).toContain("width: 45%");
  });

  it("needs and wants (B7a): solid brand or light brand, with the guide's 2 Ink marker standing out of the bar", () => {
    const { container } = render(<ProgressBar valuePercent={31} size="summary" tone="needs" guidePercent={50} />);
    expect(container.querySelector("[data-fill]")).toHaveClass("bg-bar-from");
    const guide = container.querySelector("[data-guide]") as HTMLElement;
    expect(guide).toHaveClass("w-0.5", "bg-text", "-inset-y-1");
    expect(guide.style.left).toBe("50%");
    const { container: wants } = render(<ProgressBar valuePercent={5} size="summary" tone="wants" guidePercent={30} />);
    expect(wants.querySelector("[data-fill]")).toHaveClass("bg-bar-to");
  });
});
