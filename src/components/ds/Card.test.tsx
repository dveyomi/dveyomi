import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card } from "./Card";

describe("Card", () => {
  it("is the white card, radius 20 with the card shadow, padded 16 by default", () => {
    render(<Card label="Calendar">x</Card>);
    expect(screen.getByRole("region", { name: "Calendar" })).toHaveClass("rounded-lg", "bg-card", "shadow-card", "p-4");
  });

  it("takes list padding (16 at the sides, 4 above and below) and its own layout", () => {
    const { container } = render(
      <Card padding="list" layout="flex flex-col gap-2">
        x
      </Card>,
    );
    expect(container.firstElementChild).toHaveClass("px-4", "py-1", "flex", "flex-col", "gap-2");
    expect(container.firstElementChild).not.toHaveClass("p-4");
  });
});
