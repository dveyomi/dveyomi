import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AskCard } from "./AskCard";
import { BannerCard } from "./BannerCard";
import { ListCard } from "./ListCard";

describe("ListCard (E1, E2, E3, E7)", () => {
  it("is the white list card: radius 20, 16 sides, the card shadow, named by its heading", () => {
    render(
      <ListCard labelledBy="h">
        <h2 id="h">Coming up</h2>
      </ListCard>,
    );
    const card = screen.getByRole("region", { name: "Coming up" });
    expect(card).toHaveClass("rounded-lg", "bg-card", "px-4", "shadow-card");
  });
});

describe("AskCard and BannerCard", () => {
  it("share one banner surface", () => {
    const { container } = render(
      <>
        <BannerCard icon={null} title="t" detail="d" action={{ label: "Go", href: "/" }} />
        <AskCard icon={null} question="q" detail="d" yes={{ label: "Yes", onClick: () => {} }} no={{ label: "No", onClick: () => {} }} />
      </>,
    );
    const [banner, ask] = [...container.querySelectorAll("[data-banner]")];
    expect(banner).toBeDefined();
    expect(ask).toBeDefined();
    for (const c of ["rounded-lg", "border-selected", "border-accent-banner-border", "bg-card", "shadow-card"]) {
      expect(banner).toHaveClass(c);
      expect(ask).toHaveClass(c);
    }
  });
});
