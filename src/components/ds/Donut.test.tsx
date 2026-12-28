import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Donut } from "./Donut";

const slices = [
  { key: "housing", label: "Housing", pence: 95000, percent: 62, series: 2 as const },
  { key: "grocery", label: "Grocery", pence: 31243, percent: 20, series: 4 as const },
];

describe("Donut (B7a, B8)", () => {
  it("is a 236 ring, 24 thick on r96, one slice per category with a gap, and a table for screen readers", () => {
    const { container } = render(<Donut label="Spending by category" slices={slices}>£1,529.25</Donut>);
    expect(container.querySelector("figure")).toHaveClass("size-59");
    const rings = container.querySelectorAll("[data-slice]");
    expect(rings).toHaveLength(2);
    expect(rings[0]).toHaveAttribute("r", "96");
    expect(rings[0]).toHaveAttribute("stroke-width", "24");
    expect(rings[0]).toHaveClass("stroke-chart-2");
    expect(screen.getByRole("table", { name: "Spending by category" })).toBeInTheDocument();
    expect(screen.getByText("£1,529.25")).toBeInTheDocument();
  });

  it("the focused slice grows to 32 on r100 and the others fade to 25%", () => {
    const onSelect = vi.fn();
    const { container } = render(<Donut label="x" slices={slices} selected="grocery" onSelect={onSelect} />);
    const [housing, grocery] = container.querySelectorAll("[data-slice]");
    expect(grocery).toHaveAttribute("r", "100");
    expect(grocery).toHaveAttribute("stroke-width", "32");
    expect(housing).toHaveClass("opacity-25");
    // The fade is deliberate: the dark audit lists it apart instead of failing it (Task 13).
    expect(housing).toHaveAttribute("data-faded");
    expect(grocery).not.toHaveAttribute("data-faded");
    fireEvent.click(housing);
    expect(onSelect).toHaveBeenCalledWith("housing");
  });

  it("with nothing spent draws only the empty track (B11)", () => {
    const { container } = render(<Donut label="x" slices={[]} />);
    expect(container.querySelectorAll("[data-slice]")).toHaveLength(0);
    expect(container.querySelector("[data-track]")).toHaveClass("stroke-track");
  });
});

describe("Donut centre", () => {
  it("is a size container, so a fitted amount inside it shrinks to the hole", () => {
    const { container } = render(<Donut label="Spending by category" slices={slices}>£1,529.25</Donut>);
    expect(container.querySelector("[data-donut-centre]")).toHaveClass("@container");
  });
});
