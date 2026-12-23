import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { focusRing } from "./focus";
import { has44Target } from "./testing";

describe("Button", () => {
  it("is 52 tall at the bottom of a screen and 48 inside a card", () => {
    render(
      <>
        <Button size="bottom" variant="primary">Carry over £373.83</Button>
        <Button size="card" variant="primary">Add expense</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Carry over £373.83" })).toHaveClass("h-button");
    expect(screen.getByRole("button", { name: "Add expense" })).toHaveClass("h-button-card");
  });

  it("primary is the brand fill with white text, a pill, its label on one line", () => {
    render(<Button size="bottom" variant="primary">Save</Button>);
    const b = screen.getByRole("button", { name: "Save" });
    expect(b).toHaveClass("bg-accent", "text-accent-ink", "rounded-pill", "whitespace-nowrap");
  });

  it("tonal is the grey fill; text is a brand link 44 tall", () => {
    render(
      <>
        <Button size="bottom" variant="tonal">Add another</Button>
        <Button size="bottom" variant="text">Decide later</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Add another" })).toHaveClass("bg-card-raised", "text-text");
    const text = screen.getByRole("button", { name: "Decide later" });
    expect(text).toHaveClass("min-h-icon-button", "text-accent-fg");
    expect(text).not.toHaveClass("h-button");
  });

  it("is a link when given an href, with the same look", () => {
    render(<Button size="card" variant="primary" href="/expenses/new">Add expense</Button>);
    const link = screen.getByRole("link", { name: "Add expense" });
    expect(link).toHaveAttribute("href", "/expenses/new");
    expect(link).toHaveClass("h-button-card", "bg-accent");
  });

  it("is a type=button by default, clicks, and can be disabled", () => {
    const onClick = vi.fn();
    render(<Button size="bottom" variant="primary" onClick={onClick}>Save</Button>);
    const b = screen.getByRole("button", { name: "Save" });
    expect(b).toHaveAttribute("type", "button");
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disabled is grey and can't be pressed", () => {
    render(<Button size="bottom" variant="primary" disabled>Save</Button>);
    const b = screen.getByRole("button", { name: "Save" });
    expect(b).toBeDisabled();
    expect(b).toHaveClass("disabled:bg-card-raised", "disabled:text-muted-2");
  });

  it("every size and variant is reachable by keyboard with a 44 target", () => {
    render(
      <>
        <Button size="bottom" variant="primary">A</Button>
        <Button size="card" variant="tonal">B</Button>
        <Button size="card" variant="text">C</Button>
      </>,
    );
    for (const b of screen.getAllByRole("button")) {
      expect(has44Target(b), b.textContent!).toBe(true);
      expect(b.tabIndex).toBe(0);
      expect(b.className).toContain(focusRing);
    }
  });
});

describe("Button danger (E7 Delete)", () => {
  it("is the tonal grey fill with the label in danger red, hugging its label beside the main action", () => {
    render(<Button size="bottom" variant="danger">Delete</Button>);
    const b = screen.getByRole("button", { name: "Delete" });
    expect(b).toHaveClass("h-button", "bg-card-raised", "text-danger-fg", "font-semibold");
    expect(b).not.toHaveClass("w-full");
  });
});

describe("Button hug (C2 Add another)", () => {
  it("a tonal bottom button can hug its label beside Save; without hug it fills the row", () => {
    render(
      <>
        <Button size="bottom" variant="tonal" hug>Add another</Button>
        <Button size="bottom" variant="tonal">Keep it</Button>
      </>,
    );
    const hugging = screen.getByRole("button", { name: "Add another" });
    expect(hugging).toHaveClass("h-button", "bg-card-raised", "px-4");
    expect(hugging).not.toHaveClass("w-full");
    expect(screen.getByRole("button", { name: "Keep it" })).toHaveClass("w-full");
  });

  it("danger text (I1's Sign out): red 15/600 words, 44 tall, no fill", () => {
    render(<Button size="card" variant="dangerText">Sign out</Button>);
    const b = screen.getByRole("button", { name: "Sign out" });
    expect(b).toHaveClass("text-danger-fg", "font-semibold", "min-h-icon-button", "text-row");
    expect(b.className.split(" ").filter((c) => c.startsWith("bg-"))).toEqual([]);
  });

  it("danger tint (I3's Delete account): red words on the red tint, 52 and full width; off, it fades to 55% rather than going grey", () => {
    render(<Button size="bottom" variant="dangerTint" disabled>Delete account</Button>);
    const b = screen.getByRole("button", { name: "Delete account" });
    expect(b).toHaveClass("bg-danger-tint", "text-danger-fg", "h-button", "w-full", "disabled:opacity-55");
    expect(b.className).not.toContain("disabled:bg-card-raised");
  });

  it("ink outline (A1's Continue with Google): white, the Control edge, ink 16/600 words, 52 and full width", () => {
    render(<Button size="bottom" variant="outlineInk">Continue with Google</Button>);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toHaveClass("bg-card", "border", "border-border-control", "text-text", "font-semibold", "h-button", "w-full", "text-body", "gap-2.5");
  });
});
