import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import { Calendar } from "./Calendar";

const period = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" } as const;

function show(opts: { totals?: [IsoDate, number][]; due?: [IsoDate, number][]; unchecked?: IsoDate[]; trip?: [IsoDate, string][]; selected?: IsoDate; onSelect?: (d: IsoDate) => void }) {
  return render(
    <I18nProvider locale="en-GB" currency="GBP">
      <Calendar
        period={period}
        today="2026-12-13"
        dayTotals={new Map(opts.totals ?? [])}
        dayCounts={new Map((opts.totals ?? []).map(([d]) => [d, 1]))}
        due={opts.due ? new Map(opts.due) : undefined}
        unchecked={opts.unchecked ? new Set(opts.unchecked) : undefined}
        tripDays={opts.trip ? new Map(opts.trip) : undefined}
        selected={opts.selected ?? null}
        onSelect={opts.onSelect ?? vi.fn()}
      />
    </I18nProvider>,
  );
}
const cell = (name: RegExp) => screen.getByRole("button", { name });

describe("Calendar (B1, B4) on ds CalendarDay", () => {
  it("is a Monday-first calendar with the weekday letters, a blank before a Tuesday start, and 1 Dec where the month changes", () => {
    show({});
    expect(screen.getAllByText(/^[MTWFS]$/)).toHaveLength(7);
    expect(cell(/^Tuesday 24 November/)).toHaveTextContent("24");
    expect(cell(/^Tuesday 1 December/)).toHaveTextContent("1 Dec");
  });

  it("shows a past day's whole pounds with a bar, today's ring, and days ahead white", () => {
    show({ totals: [["2026-12-06", 12840], ["2026-12-13", 640], ["2026-12-01", 95000]] });
    const six = cell(/^Sunday 6 December: £128.40 spent/);
    expect(six).toHaveTextContent("£128");
    expect(six.querySelector("[data-bar]")).not.toBeNull();
    expect(cell(/^Sunday 13 December/)).toHaveAttribute("aria-current", "date");
    expect(cell(/^Monday 14 December/)).toHaveClass("bg-card", "border-border-line");
  });

  it("shows a payment due on a day ahead in a dashed brand chip and says it is due", () => {
    show({ due: [["2026-12-15", 1199]] });
    const c = cell(/^Tuesday 15 December: £11.99 due/);
    expect(c).toHaveTextContent("£12");
  });

  it("shows money back as +£20 in green, an unchecked payment with ! in amber, and a big day shortened", () => {
    show({ totals: [["2026-12-02", -2000], ["2026-12-03", 3500], ["2026-12-04", 120000]], unchecked: ["2026-12-03"] });
    expect(screen.getByText("+£20")).toHaveClass("text-positive-fg");
    expect(screen.getByText("! £35")).toHaveClass("text-warning-fg");
    expect(screen.getByText("£1.2k")).toBeInTheDocument();
  });

  it("stripes trip days with a plane and says which trip", () => {
    show({ trip: [["2026-12-05", "Taiwan"]] });
    const c = cell(/Taiwan trip/);
    expect(c).toHaveClass("trip-stripes");
    expect(c.querySelector("[data-trip]")).not.toBeNull();
  });

  it("presses the tapped day and tells the page", () => {
    const onSelect = vi.fn();
    show({ selected: "2026-12-06", onSelect });
    expect(cell(/^Sunday 6 December/)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(cell(/^Friday 18 December/));
    expect(onSelect).toHaveBeenCalledWith("2026-12-18");
  });
});
