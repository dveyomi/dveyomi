import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChoiceCards } from "./ChoiceCards";

const options = [
  { value: "spending", title: "From this month’s spending money", body: "Left to spend goes down: £2,356.98 → £2,306.98" },
  { value: "elsewhere", title: "Money I already had", body: "A gift, a bonus, savings in the bank. Your budget stays as it is" },
];

describe("ChoiceCards (C10s)", () => {
  it("a labelled radio group of cards: the picked one brand tint, a 1.5 brand edge and brand ink; the other Control edge", () => {
    render(<ChoiceCards label="Where is it from?" options={options} value="spending" onChange={() => {}} />);
    const group = screen.getByRole("radiogroup", { name: "Where is it from?" });
    expect(screen.getByText("Where is it from?")).toHaveClass("text-label", "font-semibold", "text-muted");
    const [picked, other] = within(group).getAllByRole("radio");
    expect(picked).toHaveAttribute("aria-checked", "true");
    expect(picked).toHaveClass("border-selected", "border-accent-selected", "bg-accent-tint", "rounded-field");
    expect(within(picked).getByText(options[0].body)).toHaveClass("text-accent-tint-ink", "text-caption");
    expect(other).toHaveAttribute("aria-checked", "false");
    expect(other).toHaveClass("border", "border-border-control", "bg-card");
    expect(within(other).getByText(options[1].body)).toHaveClass("text-muted");
  });

  it("only the body may wrap: it is marked for the layout check, the title isn't", () => {
    render(<ChoiceCards label="Where is it from?" options={options} value="spending" onChange={() => {}} />);
    expect(screen.getByText(options[1].body)).toHaveAttribute("data-wraps");
    expect(screen.getByText(options[1].title)).not.toHaveAttribute("data-wraps");
  });

  it("tapping a card picks it; a disabled one can't be picked", () => {
    const onChange = vi.fn();
    render(<ChoiceCards label="Where is it from?" options={[{ ...options[0], disabled: true }, options[1]]} value="elsewhere" onChange={onChange} />);
    const [spending, had] = screen.getAllByRole("radio");
    expect(spending).toBeDisabled();
    fireEvent.click(spending);
    fireEvent.click(had);
    expect(onChange).toHaveBeenCalledExactlyOnceWith("elsewhere");
  });

  it("radio look (I6, A2p): a radio mark on the left of each card, the label not shown, the title in ink when picked", () => {
    render(
      <ChoiceCards
        look="radio"
        label="Each budget starts"
        hideLabel
        value="monthly"
        onChange={() => {}}
        options={[
          { value: "monthly", title: "On a date each month", body: "The 24th, when you get paid" },
          { value: "last", title: "On the last working day", body: "For salaries paid at the end of the month" },
        ]}
      />,
    );
    const picked = screen.getByRole("radio", { name: /On a date each month/ });
    expect(picked.querySelector("[data-radio-mark]")).not.toBeNull();
    expect(screen.getByText("On a date each month")).toHaveClass("text-text");
    expect(screen.getByText("The 24th, when you get paid")).toHaveClass("text-muted");
    expect(screen.queryByText("Each budget starts")).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "Each budget starts" })).toBeInTheDocument();
  });
});
