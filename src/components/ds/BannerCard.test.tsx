import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BannerCard } from "./BannerCard";
import { Chip } from "./Chip";
import { IconCircle } from "./IconCircle";
import { has44Target } from "./testing";

describe("BannerCard", () => {
  it("is a white card with the brand-soft border; its action is a link with no arrow", () => {
    const { container } = render(
      <BannerCard
        icon={<IconCircle icon="calendar" tone="brand" />}
        title="Last budget ended"
        detail="£373.83 left over"
        action={{ label: "Review", href: "/review" }}
        pill={<Chip size="read" tone="warning">Action required</Chip>}
      />,
    );
    expect(container.firstElementChild).toHaveClass("bg-card", "rounded-lg", "border-selected", "border-accent-banner-border");
    const action = screen.getByRole("link", { name: "Review" });
    expect(action).toHaveAttribute("href", "/review");
    expect(action.querySelector("svg")).toBeNull();
    expect(action.textContent).toBe("Review");
    expect(has44Target(action)).toBe(true);
    expect(screen.getByText("Action required")).toBeInTheDocument();
    expect(screen.getByText("Last budget ended")).toHaveClass("font-semibold");
  });
});
