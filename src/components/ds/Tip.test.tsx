import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Tip } from "./Tip";
import { has44Target } from "./testing";

describe("Tip", () => {
  it("amber: tint, amber ink, radius 12, and no icon", () => {
    const { container } = render(<Tip tone="amber">Eating out went £22 over. Plan £180 next time?</Tip>);
    const tip = container.firstElementChild!;
    expect(tip).toHaveClass("bg-warning-tint", "text-warning-fg", "rounded-field");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("its action is a brand text link (14/600) with the given label, no pill and no arrow", () => {
    const { container } = render(
      <Tip tone="amber" action={{ label: "Use £180", href: "/budget/plan" }}>
        Eating out went £22 over. Plan £180 next time?
      </Tip>,
    );
    const link = screen.getByRole("link", { name: "Use £180" });
    expect(link).toHaveAttribute("href", "/budget/plan");
    expect(link).toHaveClass("text-accent-fg", "text-label", "font-semibold", "whitespace-nowrap");
    expect(link).not.toHaveClass("rounded-pill");
    expect(link.textContent).toBe("Use £180");
    expect(has44Target(link)).toBe(true);
    expect(container.querySelector("svg")).toBeNull();
  });

  it("an action with only onClick is a button that looks the same", () => {
    const onClick = vi.fn();
    render(<Tip tone="danger" action={{ label: "Move money", onClick }}>Grocery is £12 over.</Tip>);
    const b = screen.getByRole("button", { name: "Move money" });
    expect(b).toHaveClass("text-accent-fg");
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("an inline action follows the sentence, underlined in the tip's own ink, with a 44 target (C2n)", () => {
    const onClick = vi.fn();
    render(
      <Tip tone="info" action={{ label: "It’s a different payment", onClick, inline: true }}>
        This is your Netflix payment due Sun 20 Dec, so it won’t be added again.
      </Tip>,
    );
    const b = screen.getByRole("button", { name: "It’s a different payment" });
    expect(b.closest("p")).toHaveTextContent("This is your Netflix payment due Sun 20 Dec, so it won’t be added again. It’s a different payment");
    expect(b).toHaveClass("underline", "font-semibold");
    expect(b).not.toHaveClass("text-accent-fg", "whitespace-nowrap");
    expect(has44Target(b)).toBe(true);
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("info: brand tint with the banner's brand-soft edge (the boards' brand at 20%); danger: red tint", () => {
    const { container } = render(
      <>
        <Tip tone="info">Your next budget gets £4,260.06 to spend from 24 Dec.</Tip>
        <Tip tone="danger">Grocery is £12 over.</Tip>
      </>,
    );
    const [info, danger] = [...container.children];
    expect(info).toHaveClass("bg-accent-tint", "border-accent-banner-border", "text-accent-tint-ink");
    expect(info).not.toHaveClass("border-accent-soft");
    expect(danger).toHaveClass("bg-danger-tint", "text-danger-fg");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("plain info: no edge and 10/12 of padding, as B7e, B7f, B7g and G3 draw it (and their DK boards)", () => {
    const { container } = render(
      <Tip tone="info" plain>
        A common guide is up to 50% of income on needs, 30% on wants and 20% saved.
      </Tip>,
    );
    expect(container.firstElementChild).toHaveClass("bg-accent-tint", "text-accent-tint-ink", "text-label", "px-3", "py-2.5");
    expect(container.firstElementChild!.className).not.toMatch(/\bborder\b/);
  });

  it("danger reads at 14 on 12 of padding, as D10 and H3-10 draw it (not the amber tip's 13)", () => {
    const { container } = render(<Tip tone="danger">Move money from a category with some left, or take it from savings.</Tip>);
    expect(container.firstElementChild).toHaveClass("text-label", "px-3.5", "py-3");
    expect(container.firstElementChild).not.toHaveClass("text-caption");
  });

  it("info with the board's info mark (A2's weekend line): the icon in the tip's ink before the words", () => {
    render(<Tip tone="info" icon="info">If payday is a weekend or bank holiday, your budget starts the working day before.</Tip>);
    const tip = screen.getByText(/If payday is a weekend/).closest("div")!;
    expect(tip.querySelector("svg")).not.toBeNull();
  });
});
