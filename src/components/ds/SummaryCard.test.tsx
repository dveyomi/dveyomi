import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SummaryCard } from "./SummaryCard";
import { has44Target } from "./testing";

const bills = { duePence: 12298, byDate: "2026-12-23", count: 5, href: "/expenses/recurring" };

describe("SummaryCard", () => {
  it("is a white card, radius 20, with the label and the amount at card size", () => {
    const { container } = render(<SummaryCard label="Left to spend" amountPence={235698} />);
    expect(container.firstElementChild).toHaveClass("bg-card", "rounded-lg");
    expect(screen.getByText("Left to spend")).toHaveClass("text-caption", "text-muted");
    expect(screen.getByText("£2,356.98")).toHaveClass("text-amount-card");
  });

  it("with bills, shows '£122.98 in bills by 23 Dec' and '5 payments', linking to href", () => {
    render(<SummaryCard label="Left to spend" amountPence={235698} bills={bills} />);
    const link = screen.getByRole("link", { name: /in bills by/ });
    expect(link).toHaveAttribute("href", "/expenses/recurring");
    expect(link).toHaveTextContent("£122.98 in bills by 23 Dec");
    expect(link).toHaveTextContent("5 payments");
  });

  it("spaces its rows 10 apart when it ends with a bills or invite row (D1, E4), 12 otherwise (D3, D10–D13)", () => {
    const { container: withBills } = render(<SummaryCard label="Left to spend" amountPence={1} bills={bills} />);
    expect(withBills.firstElementChild).toHaveClass("gap-2.5");
    const { container: plain } = render(<SummaryCard label="Left to spend" amountPence={1} />);
    expect(plain.firstElementChild).toHaveClass("gap-3");
  });

  it("says 1 payment for one", () => {
    render(<SummaryCard label="Left to spend" amountPence={1} bills={{ ...bills, count: 1 }} />);
    expect(screen.getByRole("link", { name: /in bills by/ })).toHaveTextContent("1 payment");
    expect(screen.getByRole("link", { name: /in bills by/ })).not.toHaveTextContent("1 payments");
  });

  it("has no bills row without bills", () => {
    render(<SummaryCard label="Left to spend" amountPence={235698} />);
    expect(screen.queryByText(/in bills by/)).toBeNull();
  });

  it("tapping the bar shows '£1,529.25 spent of £3,886.23'; tapping again closes it", () => {
    render(
      <SummaryCard
        label="Left to spend"
        amountPence={235698}
        bar={{ spentPence: 152925, totalPence: 388623, elapsedShare: 0.66 }}
      />,
    );
    const bar = screen.getByRole("button", { name: "Show amount spent" });
    expect(has44Target(bar)).toBe(true);
    expect(bar).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(bar);
    expect(screen.getByRole("tooltip")).toHaveTextContent("£1,529.25 spent of £3,886.23");
    expect(bar).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(document.querySelector("[data-tooltip-backdrop]")!);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("marks how much of the budget has gone by on the bar", () => {
    const { container } = render(
      <SummaryCard label="Left to spend" amountPence={1} bar={{ spentPence: 36, totalPence: 100, elapsedShare: 0.66 }} />,
    );
    expect(container.querySelector("[data-elapsed]")?.getAttribute("style")).toContain("66%");
  });

  it("shows the one line, a status and children", () => {
    render(
      <SummaryCard label="Left to spend" amountPence={1} line={<span>£189.86 a day · 11 days left</span>} status={<span>On track</span>}>
        <p>child</p>
      </SummaryCard>,
    );
    expect(screen.getByText("£189.86 a day · 11 days left")).toBeInTheDocument();
    expect(screen.getByText("On track")).toBeInTheDocument();
    expect(screen.getByText("child")).toBeInTheDocument();
  });

  it("over budget: the amount in red (D10)", () => {
    render(<SummaryCard label="Over budget by" amountPence={8420} amountTone="over" />);
    expect(screen.getByText("£84.20").closest(".text-danger-fg")).not.toBeNull();
  });

  it("with no recurring payments, its last row invites you to add them (E4)", () => {
    render(<SummaryCard label="Left to spend" amountPence={1} invite={{ label: "Add your bills and subscriptions", href: "/expenses/recurring" }} />);
    const link = screen.getByRole("link", { name: "Add your bills and subscriptions" });
    expect(link).toHaveAttribute("href", "/expenses/recurring");
    expect(link).toHaveClass("min-h-picker", "border-t", "text-accent-fg", "font-semibold");
    expect(link.querySelector("svg")).not.toBeNull();
  });

  it("with an icon, sets the label and amount beside it (a category's screen, D3)", () => {
    const { container } = render(<SummaryCard label="Left to spend" amountPence={2150} icon={<span data-testid="icon" />} />);
    const top = screen.getByTestId("icon").parentElement!;
    expect(top).toHaveClass("flex", "items-center");
    expect(top).toHaveTextContent("Left to spend£21.50");
    expect(container.querySelectorAll("section > *")[0]).toBe(top);
  });
});

describe("SummaryCard with two figures (E1)", () => {
  it("shows the label, then two 24 figures side by side with a line between", () => {
    render(
      <SummaryCard
        label="This budget · 24 Nov – 23 Dec"
        figures={[
          { label: "Left to pay", pence: 12298 },
          { label: "Paid", pence: 95000 },
        ]}
      />,
    );
    expect(screen.getByText("This budget · 24 Nov – 23 Dec")).toHaveClass("text-caption", "text-muted");
    const terms = screen.getAllByRole("term").map((t) => t.textContent);
    expect(terms).toEqual(["Left to pay", "Paid"]);
    const values = screen.getAllByRole("definition");
    expect(values.map((v) => v.textContent)).toEqual(["£122.98", "£950.00"]);
    expect(values[0].firstElementChild).toHaveClass("text-figure", "font-semibold");
    expect(values[1].parentElement).toHaveClass("border-l", "border-border-line");
  });
});

describe("SummaryCard with a smaller amount (C13)", () => {
  it("puts the label over a 24 amount, with the status beside both", () => {
    render(<SummaryCard label="Total" amountPence={9484} amountSize="figure" status={<p>From this budget</p>} />);
    const amount = screen.getByText("£94.84");
    expect(amount.closest("[data-figure]")).toHaveClass("text-figure", "font-semibold");
    expect(screen.getByText("Total").parentElement).toContainElement(amount);
    expect(screen.getByText("Total").parentElement).not.toContainElement(screen.getByText("From this budget"));
  });
});
