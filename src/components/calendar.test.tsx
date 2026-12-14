import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import { Calendar } from "./Calendar";

const period = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" } as const;

function show(opts: { totals?: [IsoDate, number][]; due?: [IsoDate, number][]; unchecked?: IsoDate[]; trip?: [IsoDate, string][] }) {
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
        onSelect={vi.fn()}
      />
    </I18nProvider>,
  );
}
const cell = (name: RegExp) => screen.getByRole("button", { name });

describe("Calendar: what is due", () => {
  it("shows a payment due on a day ahead with a dashed outline and says it is due", () => {
    show({ due: [["2026-12-15", 3500]] });
    const c = cell(/^Tuesday 15 December/);
    expect(c).toHaveAccessibleName("Tuesday 15 December: £35.00 due");
    const due = c.querySelector("[data-due='true']");
    expect(due).toHaveTextContent("£35");
    expect(c.className).toMatch(/border-dashed/);
  });

  it("shows money back as +£20 in green, never a minus", () => {
    show({ totals: [["2026-12-10", -2000]] });
    const c = cell(/^Thursday 10 December/);
    const amt = c.querySelector("[data-amount='phone']")!;
    expect(amt).toHaveTextContent(/^\+£20$/);
    expect(amt.parentElement).toHaveClass("text-positive-fg");
    expect(c).toHaveAccessibleName("Thursday 10 December: £20.00 back");
  });

  it("marks a day with an unchecked recurring payment with ! in amber", () => {
    show({ totals: [["2026-12-01", 95000]], unchecked: ["2026-12-01"] });
    const c = cell(/^Tuesday 1 December/);
    const mark = c.querySelector("[data-unchecked='true']")!;
    expect(mark).toHaveTextContent("!");
    expect(mark).toHaveClass("text-warning-fg");
    expect(c).toHaveAccessibleName("Tuesday 1 December: £950.00, not checked yet");
  });

  it("shortens a big day to £1.2k on a phone", () => {
    show({ totals: [["2026-12-02", 123456]] });
    expect(cell(/^Wednesday 2 December/).querySelector("[data-amount='phone']")).toHaveTextContent("£1.2k");
  });
});

describe("Calendar: trip days", () => {
  it("marks each day of a trip with a plane and says which trip", () => {
    show({ totals: [["2026-12-05", 4210]], trip: [["2026-12-05", "Taiwan"], ["2026-12-06", "Taiwan"]] });
    const c = cell(/^Saturday 5 December/);
    expect(c).toHaveAccessibleName("Saturday 5 December: £42.10 spent, 1 expense · Taiwan trip");
    expect(c.querySelector("[data-trip]")).not.toBeNull();
    expect(cell(/^Sunday 6 December/)).toHaveAccessibleName("Sunday 6 December: no expenses · Taiwan trip");
    expect(cell(/^Monday 7 December/).querySelector("[data-trip]")).toBeNull();
  });
});
