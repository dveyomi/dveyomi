import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DueItem } from "@/lib/calc";
import type { ExpenseTxn, ExpensesView } from "@/lib/data/expenses";
import type { UpcomingView } from "@/lib/data/recurring";
import { ExpensesOverview } from "./ExpensesOverview";
import { ExpensesHeader } from "./ExpensesHeader";

vi.mock("@/app/(app)/expenses/actions", () => ({ removeExpenseAction: vi.fn() }));
const rec = vi.hoisted(() => ({ confirmOccurrenceAction: vi.fn(), addEarlyAction: vi.fn(), skipDateAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/recurring/actions", () => rec);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const TODAY = "2026-12-13";
const PERIOD = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
const NEXT = { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" };
const categories = [
  { id: "bills", name: "Bills", kind: "need" as const },
  { id: "fun", name: "Fun", kind: "want" as const },
];

function due(name: string, date: string, pence: number, cat = "bills", ruleId = name): DueItem {
  return { ruleId, name, categoryId: cat, frequency: "monthly", date, pence };
}
const FIVE = [
  due("Netflix", "2026-12-15", 1099, "fun"),
  due("Gym", "2026-12-18", 3500, "fun"),
  due("Phone", "2026-12-20", 2000),
  due("Energy", "2026-12-22", 6000),
  due("Spotify", "2026-12-23", 199, "fun"),
];

function txn(id: string, name: string, pence: number, date: string, cat = "bills", extra: Partial<ExpenseTxn> = {}): ExpenseTxn {
  const c = categories.find((x) => x.id === cat)!;
  return {
    id, name, amountPence: pence, date, categoryId: cat, categoryName: c.name, categoryKind: c.kind,
    fundId: null, fundName: null, unchecked: false, paidWith: "card", cash: null, ...extra,
  };
}

function data(transactions: ExpenseTxn[], period = PERIOD): ExpensesView {
  return {
    range: "period",
    window: { month: "2026-11", current: period, previous: { start: "2026-10-24", end: "2026-11-23", nextStart: "2026-11-24" } },
    currentPeriodMonth: "2026-11",
    transactions,
    categories,
  };
}
function upcoming(over: Partial<UpcomingView> = {}): UpcomingView {
  return { period: PERIOD, nextPeriod: NEXT, due: FIVE, next: [], paid: [], hasRules: true, ...over };
}
function show(opts: { txns?: ExpenseTxn[]; up?: UpcomingView; today?: string; period?: typeof PERIOD } = {}) {
  return render(
    <ExpensesOverview
      data={data(opts.txns ?? [txn("r", "Rent", 95000, "2026-12-01")], opts.period)}
      today={opts.today ?? TODAY}
      initialView="calendar"
      upcoming={opts.up ?? upcoming()}
    />,
  );
}

beforeEach(() => {
  rec.addEarlyAction.mockReset().mockResolvedValue({});
  rec.skipDateAction.mockReset().mockResolvedValue({});
  router.refresh.mockReset();
});

describe("Expenses header", () => {
  it("has one labelled Trips button and no Cash, Recurring or Import icons", () => {
    render(<ExpensesHeader />);
    const links = screen.getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Trips", "/expenses/trips"]]);
  });
});

describe("Left to pay under the total", () => {
  it("says what is left to pay by the last due date", () => {
    show();
    expect(screen.getByText("£127.98 left to pay by 23 Dec")).toBeInTheDocument();
  });

  it("says Day 1 of 30 on the first day of a budget with nothing due", () => {
    show({ today: "2026-11-24", txns: [], up: upcoming({ due: [] }) });
    expect(screen.getByText("Day 1 of 30")).toBeInTheDocument();
  });

  it("says neither when nothing is due and it is not day 1", () => {
    show({ up: upcoming({ due: [] }) });
    expect(screen.queryByText(/left to pay by|Day \d+ of/)).toBeNull();
  });
});

describe("Coming up", () => {
  it("lists each payment with its due line and links to all recurring payments", () => {
    show();
    const card = screen.getByRole("region", { name: "Coming up" });
    const rows = within(card).getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent("Netflix");
    expect(rows[0]).toHaveTextContent("Due Tue 15 Dec · every month");
    expect(rows[0]).toHaveTextContent("£10.99");
    expect(within(card).getByRole("link", { name: /All recurring payments/ })).toHaveAttribute("href", "/expenses/recurring");
    expect(within(card).getByText("5 left to pay · £127.98")).toBeInTheDocument();
    // Dividers only between rows.
    expect(rows[0].parentElement!.className).toContain("[&>*+*]:border-t");
  });

  it("with no recurring payments, shows a centred empty state that adds one", () => {
    show({ up: upcoming({ due: [], hasRules: false }) });
    const card = screen.getByRole("region", { name: "Coming up" });
    expect(card).toHaveTextContent("Nothing coming up yet");
    expect(within(card).getByRole("link", { name: "Add a recurring payment" })).toHaveAttribute(
      "href",
      "/expenses/new?repeat=monthly&returnTo=%2Fexpenses",
    );
  });
});

describe("A day ahead with a payment due", () => {
  it("shows the payment with Add it now and Skip this month", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /^Friday 18 December/ }));
    const day = screen.getByRole("region", { name: "Fri 18 Dec · Due" });
    expect(day).toHaveTextContent("Gym");
    fireEvent.click(within(day).getByRole("button", { name: "Add it now" }));
    await vi.waitFor(() => expect(rec.addEarlyAction).toHaveBeenCalledWith("Gym", "2026-12-18"));
    const skip = within(day).getByRole("button", { name: "Skip this month" });
    await vi.waitFor(() => expect(skip).toBeEnabled());
    fireEvent.click(skip);
    await vi.waitFor(() => expect(rec.skipDateAction).toHaveBeenCalledWith("Gym", "2026-12-18"));
  });

  it("a past day still shows its expenses with Show recent", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /^Tuesday 1 December/ }));
    expect(screen.getByText("Rent")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Show recent/ })).toBeInTheDocument();
  });
});

describe("A fresh budget", () => {
  it("on day 1 with no expenses, Recent invites the first one", () => {
    show({ today: "2026-11-24", txns: [] });
    expect(screen.getByText("A fresh budget starts today")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add an expense" })).toHaveAttribute("href", expect.stringContaining("/expenses/new"));
  });
});

describe("Trips page actions", () => {
  it("has Cash next to New trip", async () => {
    const { TripsActions } = await import("./TripsActions");
    render(<TripsActions />);
    expect(screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Cash", "/expenses/cash"],
      ["New trip", "/expenses/trips/new"],
    ]);
  });
});
