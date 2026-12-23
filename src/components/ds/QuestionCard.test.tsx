import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QuestionCard } from "./QuestionCard";
import { has44Target } from "./testing";

const choices = [
  { id: "next", label: "Next budget", tag: "Default" as const },
  { id: "fund", label: "Emergency savings", tag: "Suggested" as const },
  { id: "split", label: "Split it" },
];

function card(props: Partial<Parameters<typeof QuestionCard>[0]> = {}) {
  return render(
    <QuestionCard
      label="Left over"
      amountPence={37383}
      context="You spent £3,512.40 of £3,886.23"
      question="Where should the rest go?"
      choices={choices}
      value="next"
      onChange={() => {}}
      primary={{ label: "Carry over £373.83", onClick: () => {} }}
      onDecideLater={() => {}}
      {...props}
    />,
  );
}

describe("QuestionCard", () => {
  it("shows the label, the amount at card size, the context and the question as a title", () => {
    card();
    expect(screen.getByText("Left over")).toBeInTheDocument();
    expect(screen.getByText("£373.83")).toHaveClass("text-amount-card");
    expect(screen.getByText("You spent £3,512.40 of £3,886.23")).toHaveClass("text-caption", "text-muted");
    expect(screen.getByRole("heading", { name: "Where should the rest go?" })).toHaveClass("text-heading", "font-semibold");
  });

  it("keeps Default in brand ink when another choice is picked, and Suggested grey (D9s)", () => {
    card({ value: "split" });
    expect(screen.getByText("Default")).toHaveClass("text-accent-tint-ink");
    expect(screen.getByText("Suggested")).toHaveClass("text-muted");
  });

  it("shows a Suggested tag when a choice has one", () => {
    card();
    expect(screen.getByRole("radio", { name: /Emergency savings/ })).toHaveTextContent("Suggested");
  });

  it("shows no tag text when no choice has one (a question about what already happened)", () => {
    card({
      question: "What happened to it?",
      choices: [
        { id: "kept", label: "I still have it" },
        { id: "back", label: "I changed it back" },
        { id: "spent", label: "I spent it" },
      ],
      value: "kept",
      primary: { label: "Confirm", onClick: () => {} },
    });
    expect(screen.queryByText("Default")).toBeNull();
    expect(screen.queryByText("Suggested")).toBeNull();
  });

  it("choice boxes are 52, radius 12, Control border; the picked one is brand tint with a 1.5 brand border", () => {
    card();
    const picked = screen.getByRole("radio", { name: /Next budget/ });
    const other = screen.getByRole("radio", { name: /Split it/ });
    expect(picked).toHaveAttribute("aria-checked", "true");
    expect(other).toHaveAttribute("aria-checked", "false");
    expect(other).toHaveClass("min-h-picker", "rounded-field", "border", "border-border-control");
    expect(picked).toHaveClass("bg-accent-tint", "border-selected", "border-accent-selected");
  });

  it("picking a choice calls onChange with its id", () => {
    const onChange = vi.fn();
    card({ onChange });
    fireEvent.click(screen.getByRole("radio", { name: /Split it/ }));
    expect(onChange).toHaveBeenCalledWith("split");
  });

  it("renders the primary label exactly, as a 48 card button inside the card", () => {
    const onClick = vi.fn();
    const { container } = card({ primary: { label: "Carry over £373.83", onClick } });
    const button = screen.getByRole("button", { name: "Carry over £373.83" });
    expect(button.textContent).toBe("Carry over £373.83");
    expect(button).toHaveClass("h-button-card", "bg-accent");
    expect(container.firstElementChild!.contains(button)).toBe(true);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("Decide later is a text button inside the card that calls onDecideLater", () => {
    const onDecideLater = vi.fn();
    card({ onDecideLater });
    const later = screen.getByRole("button", { name: "Decide later" });
    expect(later).toHaveClass("text-accent-fg");
    expect(has44Target(later)).toBe(true);
    fireEvent.click(later);
    expect(onDecideLater).toHaveBeenCalledOnce();
  });

  it("has no Decide later without onDecideLater", () => {
    card({ onDecideLater: undefined });
    expect(screen.queryByRole("button", { name: "Decide later" })).toBeNull();
  });

  it("with an icon, sets it beside the label and amount (H4-8)", () => {
    card({ icon: <span data-testid="cash-icon" /> });
    const icon = screen.getByTestId("cash-icon");
    expect(icon.parentElement!.parentElement).toHaveTextContent("£373.83");
  });
});
