import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LeftoverLine } from "./LeftoverLine";
import { LeftoverRow } from "./LeftoverRow";

describe("LeftoverLine", () => {
  it("is a green 14/600 line with a tick and a divider above", () => {
    const { container } = render(<LeftoverLine>£373.83 left over, carried into your next budget</LeftoverLine>);
    const line = container.firstElementChild!;
    expect(line).toHaveClass("border-t", "border-border", "text-label", "font-semibold", "text-positive-fg");
    expect(line.querySelector("svg")?.getAttribute("class")).toContain("lucide-check");
    expect(line).toHaveTextContent("£373.83 left over, carried into your next budget");
  });
});

describe("LeftoverRow", () => {
  it("is a quiet row: the amount on the left in Ink 2, where it went on the right", () => {
    render(<LeftoverRow amountPence={15820} label="left over" where="Moved to Emergency savings" />);
    expect(screen.getByText("£158.20 left over")).toHaveClass("text-muted");
    expect(screen.getByText("Moved to Emergency savings")).not.toHaveClass("text-muted");
  });
});
