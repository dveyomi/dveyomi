import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppLogo } from "./AppLogo";

describe("AppLogo (A1)", () => {
  it("a 64 tile, radius 20, the brand gradient, the pound sign in white at 32", () => {
    const { container } = render(<AppLogo />);
    const tile = container.firstElementChild!;
    expect(tile).toHaveClass("size-16", "rounded-lg", "bg-linear-135", "from-accent", "to-accent-2", "text-accent-ink");
    expect(tile).toHaveAttribute("aria-hidden", "true");
    expect(tile.querySelector("svg")).toHaveClass("size-8");
  });
});
