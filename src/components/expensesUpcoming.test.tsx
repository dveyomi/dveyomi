import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { monthlyOn, type DueItem } from "@/lib/calc";
import type { ExpenseTxn, ExpensesView } from "@/lib/data/expenses";
import type { UpcomingView } from "@/lib/data/recurring";
import { ExpensesOverview } from "./ExpensesOverview";
import { ExpensesHeader } from "./ExpensesHeader";

vi.mock("@/app/(app)/expenses/actions", () => ({ removeExpenseAction: vi.fn() }));
const rec = vi.hoisted(() => ({ addEarlyAction: vi.fn(), skipDateAction: vi.fn() }));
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
// B1's Coming up: £122.98 left to pay.
const FIVE = [
  due("Spotify", "2026-12-15", 1199, "fun"),
  due("Gym", "2026-12-18", 3500, "fun"),
  due("Netflix", "2026-12-20", 1099, "fun"),
  due("Phone", "2026-12-22", 2500),
  due("Clearpay · Zara", "2026-12-23", 4000),
];

function txn(id: string, name: string, pence: number, date: string, cat = "bills", extra: Partial<ExpenseTxn> = {}): ExpenseTxn {
  const c = categories.find((x) => x.id === cat)!;
  return {
    id, name, amountPence: pence, date, categoryId: cat, categoryName: c.name, categoryKind: c.kind,
    fundId: null, fundName: null, automatic: false, paidWith: "card", cash: null,
    source: extra.fundId ? { kind: "fund", fundId: extra.fundId, name: extra.fundName ?? "" } : { kind: "budget" }, ...extra,
  };
}

function data(transactions: ExpenseTxn[], period = PERIOD): ExpensesView {
  return {
    range: "period",
    window: { month: "2026-11", current: period, previous: { start: "2026-10-24", end: "2026-11-23", nextStart: "2026-11-24" } },
    currentPeriodMonth: "2026-11",
    payContext: { pay: monthlyOn(24), holidays: [], stored: [] },
    incomePence: 428623,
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

describe("Bills under the total (B1)", () => {
  it("a 28 brand chip says the bills left to pay by the budget's end and opens Recurring", () => {
    show();
    const chip = screen.getByRole("link", { name: "£122.98 in bills by 23 Dec" });
    expect(chip).toHaveAttribute("href", "/expenses/recurring");
    expect(chip).toHaveClass("h-chip-tap", "bg-accent-tint");
  });

  it("the spent total is a line of its own, so the chip always sits under it (R38a, B1)", () => {
    show();
    const total = document.querySelector("[data-spent-total]")!;
    expect(total).toHaveClass("block");
    expect(total.tagName).toBe("SPAN");
    const chip = screen.getByRole("link", { name: /in bills by/ });
    expect(total.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("says Day 1 of 30 on the first day of a budget with nothing due", () => {
    show({ today: "2026-11-24", txns: [], up: upcoming({ due: [] }) });
    expect(screen.getByText("Day 1 of 30")).toBeInTheDocument();
  });

  it("says neither when nothing is due and it is not day 1", () => {
    show({ up: upcoming({ due: [] }) });
    expect(screen.queryByText(/in bills by|Day \d+ of/)).toBeNull();
  });
});

describe("Coming up", () => {
  it("after Recent: what's left to pay, See all, and each payment due (B1)", () => {
    show();
    const card = screen.getByRole("region", { name: "Coming up" });
    const rows = within(card).getAllByRole("link").filter((l) => l.textContent !== "See all");
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent("Spotify");
    expect(rows[0]).toHaveTextContent("Due Tue 15 Dec");
    expect(rows[0]).toHaveTextContent("£11.99");
    expect(within(card).getByRole("link", { name: "See all" })).toHaveAttribute("href", "/expenses/recurring");
    expect(within(card).getByText("£122.98 left to pay")).toBeInTheDocument();
    const recent = screen.getByRole("heading", { name: "Recent" });
    expect(recent.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("with nothing set up, stays above Recent as an invitation that opens Recurring payments (E3)", () => {
    show({ up: upcoming({ due: [], hasRules: false }) });
    const card = screen.getByRole("region", { name: "Coming up" });
    expect(card).toHaveTextContent("Nothing coming up yet");
    expect(within(card).getByRole("link", { name: "Add a recurring payment" })).toHaveAttribute("href", "/expenses/recurring");
    const recent = screen.queryByRole("heading", { name: "Recent" });
    if (recent) expect(card.compareDocumentPosition(recent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("A day ahead with a payment due (B3)", () => {
  it("shows the payment, how often, with Add it now and Skip this month, each going back to Recent", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /^Friday 18 December/ }));
    let day = screen.getByRole("region", { name: "Fri 18 Dec" });
    expect(day).toHaveTextContent("Fri 18 Dec · Due");
    expect(day).toHaveTextContent("Gym");
    expect(day).toHaveTextContent("Every month");
    expect(within(day).getByText("£35.00")).toHaveClass("text-accent-tint-ink");
    expect(screen.queryByRole("region", { name: "Coming up" })).toBeNull();
    fireEvent.click(within(day).getByRole("button", { name: "Add it now" }));
    await vi.waitFor(() => expect(rec.addEarlyAction).toHaveBeenCalledWith("Gym", "2026-12-18"));
    await vi.waitFor(() => expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /^Friday 18 December/ }));
    day = screen.getByRole("region", { name: "Fri 18 Dec" });
    fireEvent.click(within(day).getByRole("button", { name: "Skip this month" }));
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

  it("A4: Recent keeps its heading, and the Coming up invitation sits under it", () => {
    show({ today: "2026-11-24", txns: [], up: upcoming({ due: [], hasRules: false }) });
    const recent = screen.getByRole("heading", { name: "Recent" });
    const coming = screen.getByRole("heading", { name: "Coming up" });
    expect(recent.compareDocumentPosition(coming) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("Before setup (A5, R118, R119)", () => {
  const month = { start: "2026-12-01", end: "2026-12-31", nextStart: "2027-01-01" };
  function before(txns: ExpenseTxn[] = []) {
    const d = { ...data(txns, month), range: "month" as const, window: { month: "2026-12", current: month, previous: { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" } }, incomePence: null };
    return render(<ExpensesOverview data={d} today={TODAY} initialView="calendar" upcoming={upcoming({ due: [], hasRules: false })} noBudget />);
  }

  it("a banner above the tabs opens setup with ✕ (A7)", () => {
    before();
    expect(screen.getByText("Set up your budget")).toBeInTheDocument();
    expect(screen.getByText("See what you can spend each day")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Set up/ })).toHaveAttribute("href", "/onboarding?from=later");
    const banner = screen.getByText("Set up your budget");
    const tabs = screen.getByRole("radiogroup", { name: "Expenses view" });
    expect(banner.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("the calendar month, Spent in December with no ⓘ, Recent says Nothing added yet, then Coming up", () => {
    before();
    // The calendar's caption (Analytics, beside it on wide screens, says it too).
    expect(screen.getAllByText("Spent in December")[0]).toHaveClass("text-caption");
    expect(screen.queryByRole("button", { name: "Spent: where it came from" })).toBeNull();
    expect(screen.getByText("Nothing added yet")).toBeInTheDocument();
    expect(screen.getByText("Everything you add shows up on its day. Your first expense will appear here.")).toBeInTheDocument();
    const recent = screen.getByRole("heading", { name: "Recent" });
    const coming = screen.getByRole("heading", { name: "Coming up" });
    expect(recent.compareDocumentPosition(coming) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("no bills chip, even with bills due (nothing holds money back without a budget)", () => {
    const d = { ...data([], month), range: "month" as const, window: { month: "2026-12", current: month, previous: { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" } } };
    render(<ExpensesOverview data={d} today={TODAY} initialView="calendar" upcoming={upcoming()} noBudget />);
    expect(screen.queryByRole("link", { name: /in bills by/ })).toBeNull();
  });
});
