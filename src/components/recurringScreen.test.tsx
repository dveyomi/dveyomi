import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DueItem, Frequency } from "@/lib/calc";
import type { RecurringItem, UpcomingView } from "@/lib/data/recurring";
import { RecurringScreen } from "./RecurringScreen";

vi.mock("@/app/(app)/expenses/recurring/actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const TODAY = "2026-12-13";
const PERIOD = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
const NEXT = { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" };
const cats = [
  { id: "bills", name: "Bills", kind: "need" as const },
  { id: "fun", name: "Fun", kind: "want" as const },
];

function rule(name: string, pence: number, frequency: Frequency, anchor: string, over: Partial<RecurringItem> = {}): RecurringItem {
  return {
    id: name, name, categoryId: "fun", categoryName: "Fun", categoryKind: "want", fundId: null, frequency,
    rule: { frequency, anchorDate: anchor, endDate: null, pausedUntil: null, skippedDates: [] },
    prices: [{ effectiveFrom: anchor, amountPence: pence }], currentPence: pence, nextDue: "2026-12-18",
    status: { kind: "active" }, debt: null, ...over,
  };
}
const RULES: RecurringItem[] = [
  rule("Rent", 95000, "monthly", "2026-01-01", { categoryId: "bills", categoryName: "Bills", categoryKind: "need" }),
  rule("Gym", 3500, "monthly", "2026-01-18"),
  rule("Phone", 2500, "monthly", "2026-01-20", { categoryId: "bills", categoryName: "Bills", categoryKind: "need" }),
  rule("Spotify", 1199, "monthly", "2026-01-23"),
  rule("Netflix", 1099, "monthly", "2026-01-15"),
  rule("Clearpay", 4000, "monthly", "2026-11-22", {
    rule: { frequency: "monthly", anchorDate: "2026-11-22", endDate: "2027-02-22", pausedUntil: null, skippedDates: [] },
    status: { kind: "ends", on: "2027-02-22" },
    debt: { name: "Clearpay · Zara", leftPence: 8000 },
  }),
  rule("Prime", 9500, "annually", "2026-03-14"),
  rule("Disney+", 799, "monthly", "2026-01-05", { status: { kind: "paused", until: "2027-02-05" } }),
];
const d = (name: string, date: string, pence: number): DueItem => ({ ruleId: name, name, categoryId: "fun", frequency: "monthly", date, pence });
const UP: UpcomingView = {
  period: PERIOD,
  nextPeriod: NEXT,
  due: [d("Netflix", "2026-12-15", 1099), d("Gym", "2026-12-18", 3500), d("Phone", "2026-12-20", 2500), d("Clearpay", "2026-12-22", 4000), d("Spotify", "2026-12-23", 1199)],
  next: [d("Rent", "2027-01-01", 95000)],
  paid: [{ ruleId: "Rent", name: "Rent", categoryId: "bills", date: "2026-12-01", pence: 95000 }],
  hasRules: true,
};

const show = (rules = RULES, up = UP) => render(<RecurringScreen upcoming={up} rules={rules} today={TODAY} period={PERIOD} categories={cats} />);

describe("RecurringScreen", () => {
  it("opens on Upcoming with this budget's left to pay and paid, then three sections", () => {
    show();
    expect(screen.getByRole("tab", { name: "Upcoming" })).toHaveAttribute("aria-selected", "true");
    const card = screen.getByRole("region", { name: /This budget/ });
    expect(within(card).getByText("Left to pay").nextSibling).toHaveTextContent("£122.98");
    expect(within(card).getByText("Paid").nextSibling).toHaveTextContent("£950.00");
    expect(screen.getByRole("heading", { name: "Left to pay · by 23 Dec" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Next budget · from 24 Dec" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Paid" })).toBeInTheDocument();
    expect(screen.getByText("Paid Tue 1 Dec ✓")).toBeInTheDocument();
  });

  it("All groups payments and totals them a month and a year", () => {
    show();
    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Every month", "Paying off", "Every year", "Paused"]);
    const monthly = screen.getByRole("list", { name: "Every month" });
    expect(within(monthly).getAllByRole("listitem")[1]).toHaveTextContent("18th · Wants");
    expect(screen.getByRole("list", { name: "Paying off" })).toHaveTextContent("3 of 4 left · Pays off a debt: £80 left");
    expect(screen.getByRole("list", { name: "Paused" })).toHaveTextContent("Disney+");
    expect(screen.getByText("£1,072.98 a month · £95.00 a year")).toBeInTheDocument();
  });

  it("first visit suggests common payments that open the add form", () => {
    show([], { ...UP, due: [], next: [], paid: [], hasRules: false });
    expect(screen.getByText("Add what you pay regularly")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Council tax" }).getAttribute("href")).toContain("name=Council%20tax");
    expect(screen.getByRole("link", { name: "Add a recurring payment" })).toBeInTheDocument();
  });
});
