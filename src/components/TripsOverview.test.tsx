import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TripsOverview } from "./TripsOverview";

const trip = (id: string, name: string, startDate: string, endDate: string, extra: { flag?: string; budgetPence?: number } = {}) => ({
  id, name, startDate, endDate, place: null, flag: extra.flag ?? null, budgetPence: extra.budgetPence ?? null, fundId: null, leftoverHandledAt: null, budgetSetOn: null,
});
const TAIWAN = trip("tw", "Taiwan", "2026-12-04", "2027-01-15", { flag: "🇹🇼" });
const JAPAN = trip("jp", "Japan", "2027-04-04", "2027-04-18", { flag: "🇯🇵", budgetPence: 200000 });
const LISBON = trip("li", "Lisbon", "2027-05-20", "2027-05-23", { flag: "🇵🇹" });
const PARIS = trip("pa", "Paris", "2026-08-10", "2026-08-14", { flag: "🇫🇷" });

describe("TripsOverview (H1-2)", () => {
  it("groups trips into Now, Coming up and Past, each row saying what matters for it", () => {
    render(
      <TripsOverview
        today="2026-12-13"
        now={[TAIWAN]}
        coming={[JAPAN, LISBON]}
        past={[PARIS]}
        facts={{ tw: { spentPence: 31240, todayPence: 2317, savedPence: null }, jp: { spentPence: 0, todayPence: 0, savedPence: 80000 }, li: { spentPence: 0, todayPence: 0, savedPence: null }, pa: { spentPence: 48620, todayPence: 0, savedPence: null } }}
        averagePence={9200}
      />,
    );
    const now = screen.getByRole("list", { name: "Now" });
    expect(within(now).getByText("Taiwan")).toBeInTheDocument();
    expect(within(now).getByText("Day 10 of 43 · £312.40 spent")).toBeInTheDocument();
    expect(within(now).getByText("£23.17 today")).toBeInTheDocument();

    const coming = screen.getByRole("list", { name: "Coming up" });
    expect(within(coming).getByText("4–18 Apr · saved £800 of £2,000")).toBeInTheDocument();
    expect(within(coming).getByText("In 112 days")).toBeInTheDocument();
    expect(within(coming).getByText("20–23 May · no budget")).toBeInTheDocument();

    const past = screen.getByRole("list", { name: "Past" });
    expect(within(past).getByText("Aug 2026 · 5 days · £97 a day")).toBeInTheDocument();
    expect(within(past).getByText("£486.20")).toBeInTheDocument();

    expect(screen.getByText("Your trips average £92 a day")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a trip" })).toHaveAttribute("href", "/expenses/trips/new");
    // The old page had Cash and a "How trips work" card; the design has neither.
    expect(screen.queryByText("How trips work")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /cash/i })).not.toBeInTheDocument();
    // Each group's heading sits above its card, Add a trip beside the first (H1-2).
    expect(screen.getByRole("heading", { name: "Now" }).parentElement).toContainElement(screen.getByRole("link", { name: "Add a trip" }));
    // A detail that doesn't fit takes two lines; it is never cut.
    expect(within(now).getByText("Day 10 of 43 · £312.40 spent")).toHaveClass("line-clamp-2");
    expect(within(now).getByRole("link", { name: /Taiwan/ })).toHaveAttribute("href", "/expenses/trips/tw");
  });

  it("with no past trips there is no Past heading at all (H4-9)", () => {
    render(<TripsOverview today="2026-12-13" now={[TAIWAN]} coming={[JAPAN]} past={[]} facts={{}} averagePence={null} />);
    expect(screen.queryByRole("heading", { name: "Past" })).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Coming up" })).toBeInTheDocument();
  });

  it("with no trips, says so and offers to add one, with no card (H1-1)", () => {
    const { container } = render(<TripsOverview today="2026-12-13" now={[]} coming={[]} past={[]} facts={{}} averagePence={null} />);
    expect(container.querySelector(".shadow-card")).toBeNull();
    expect(screen.getByRole("heading", { name: "No trips yet" })).toBeInTheDocument();
    expect(screen.getByText("Add a trip to see everything you spend while you're away in one place. Expenses on those dates are added for you.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a trip" })).toHaveAttribute("href", "/expenses/trips/new");
    expect(screen.queryByText(/average/)).not.toBeInTheDocument();
  });
});
