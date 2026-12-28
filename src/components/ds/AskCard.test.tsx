import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AskCard } from "./AskCard";
import { IconCircle } from "./IconCircle";

describe("AskCard (E6)", () => {
  it("is a brand-bordered card: icon, the question in 600 then the rest, and two 48 buttons sharing the row", () => {
    const yes = vi.fn();
    const no = vi.fn();
    render(
      <AskCard
        icon={<IconCircle icon="repeat" tone="brand" />}
        question="Is Netflix a monthly payment?"
        detail="You paid £10.99 on 20 Sep, 20 Oct and 20 Nov."
        yes={{ label: "Yes, add it", onClick: yes }}
        no={{ label: "No", onClick: no }}
      />,
    );
    const card = screen.getByRole("region", { name: "Is Netflix a monthly payment?" });
    expect(card).toHaveClass("rounded-lg", "border-selected", "border-accent-banner-border", "bg-card", "p-4", "shadow-card");
    expect(screen.getByText("Is Netflix a monthly payment?")).toHaveClass("font-semibold");
    expect(card).toHaveTextContent("Is Netflix a monthly payment? You paid £10.99 on 20 Sep, 20 Oct and 20 Nov.");
    const yesButton = screen.getByRole("button", { name: "Yes, add it" });
    const noButton = screen.getByRole("button", { name: "No" });
    expect(yesButton).toHaveClass("h-button-card", "bg-accent", "flex-1");
    expect(noButton).toHaveClass("h-button-card", "bg-card-raised", "flex-1");
    fireEvent.click(yesButton);
    fireEvent.click(noButton);
    expect(yes).toHaveBeenCalledOnce();
    expect(no).toHaveBeenCalledOnce();
  });

  it("disables both while an answer is being saved", () => {
    render(<AskCard icon={null} question="Q?" detail="D" yes={{ label: "Yes", onClick: () => {} }} no={{ label: "No", onClick: () => {} }} busy />);
    expect(screen.getByRole("button", { name: "Yes" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "No" })).toBeDisabled();
  });
});
