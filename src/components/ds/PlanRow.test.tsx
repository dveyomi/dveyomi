import Link from "next/link";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IconCircle } from "./IconCircle";
import { PlanRow } from "./PlanRow";

describe("PlanRow (H3-5, H4-2)", () => {
  it("puts the name and amount on one line, the detail and its right side under them", () => {
    render(<PlanRow icon={<IconCircle icon="plane" tone="sky" />} title="Flights" amount="£700" detail="Booked" detailEnd="✓ Paid" />);
    expect(screen.getByText("Flights")).toHaveClass("text-row", "font-medium");
    expect(screen.getByText("£700")).toHaveClass("text-row", "font-semibold", "whitespace-nowrap");
    expect(screen.getByText("Booked").parentElement).toHaveClass("text-caption", "text-muted");
    expect(screen.getByText("✓ Paid").parentElement).toHaveClass("text-caption", "text-muted");
  });

  it("adds a 6 bar under both lines (Plan vs spent)", () => {
    const { container } = render(<PlanRow icon={<span />} title="Stay" amount="£600" detail="Planned £600" detailEnd="On plan" bar={{ valuePercent: 100, size: "row", colour: 4 }} />);
    expect(container.querySelector("[data-progress]")).toHaveClass("h-bar-row");
  });

  it("a detail end that is a link stays a link (FX3: ✓ Paid · in Expenses)", () => {
    render(<PlanRow icon={<span />} title="Flights" amount="£500" detail="Booked" detailEnd={<Link href="/expenses/t1/edit">✓ Paid · in Expenses</Link>} />);
    expect(screen.getByRole("link", { name: "✓ Paid · in Expenses" })).toHaveAttribute("href", "/expenses/t1/edit");
  });
});
