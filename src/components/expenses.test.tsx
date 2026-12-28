import { monthlyOn } from "@/lib/calc";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExpenseTxn, ExpensesView } from "@/lib/data/expenses";
import type { Trip } from "@/lib/data/trips";

const actions = vi.hoisted(() => ({ removeExpenseAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/actions", () => actions);
const recurringActions = vi.hoisted(() => ({ addEarlyAction: vi.fn(), skipDateAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/recurring/actions", () => recurringActions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { AllExpenses } from "./AllExpenses";
import { ExpensesOverview } from "./ExpensesOverview";

const TODAY = "2026-11-21";
const categories = [
  { id: "food", name: "Groceries", kind: "need" as const },
  { id: "music", name: "Music", kind: "want" as const },
  { id: "travel", name: "Travel", kind: "want" as const },
];
const catName = Object.fromEntries(categories.map((c) => [c.id, c]));

function txn(
  id: string,
  name: string,
  amountPence: number,
  date: string,
  categoryId: string,
  extra: Partial<ExpenseTxn> = {},
): ExpenseTxn {
  return {
    id,
    name,
    amountPence,
    date,
    categoryId,
    categoryName: catName[categoryId].name,
    categoryKind: catName[categoryId].kind,
    fundId: null,
    fundName: null,
    automatic: false,
    paidWith: "card",
    cash: null,
    source: extra.fundId ? { kind: "fund", fundId: extra.fundId, name: extra.fundName ?? "" } : { kind: "budget" },
    ...extra,
  };
}

const NOVEMBER = {
  month: "2026-11",
  current: { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" },
  previous: { start: "2026-10-01", end: "2026-10-31", nextStart: "2026-11-01" },
};

const PERIOD_WINDOW = {
  month: "2026-10",
  current: { start: "2026-10-25", end: "2026-11-24", nextStart: "2026-11-25" },
  previous: { start: "2026-09-25", end: "2026-10-24", nextStart: "2026-10-25" },
};

const standard = [
  txn("t3", "Spotify", 1199, "2026-11-10", "music", { automatic: true }),
  txn("t1", "Tesco", 1250, "2026-11-03", "food"),
  txn("t2", "Taxi", 500, "2026-11-03", "travel", { fundId: "holiday", fundName: "Holiday" }),
  txn("t0", "October shop", 1000, "2026-10-05", "food"),
];

function view(transactions: ExpenseTxn[], over: Partial<ExpensesView> = {}): ExpensesView {
  return { range: "month", window: NOVEMBER, currentPeriodMonth: "2026-10", payContext: { pay: monthlyOn(25), holidays: [], stored: [] }, incomePence: null, transactions, categories, ...over };
}

function renderOverview(transactions = standard, opts: { initialView?: "calendar" | "analytics"; over?: Partial<ExpensesView> } = {}) {
  return render(
    <ExpensesOverview data={view(transactions, opts.over)} today={TODAY} initialView={opts.initialView ?? "calendar"} />,
  );
}

const dayCell = (label: RegExp) => screen.getByRole("button", { name: label });

beforeEach(() => {
  actions.removeExpenseAction.mockReset();
  router.push.mockReset();
  router.refresh.mockReset();
  window.history.replaceState(null, "", "/expenses");
});

describe("Calendar", () => {
  it("shows a day's total in its tile in whole pounds (1250 + 500 shows £18), and says the exact £17.50", () => {
    renderOverview();
    const cell = dayCell(/^Tuesday 3 November/);
    expect(cell).toHaveTextContent(/^3£18$/);
    expect(cell).toHaveAccessibleName("Tuesday 3 November: £17.50 spent, 2 expenses");
  });

  it("counts a fund-paid expense in the day total and in the category chart", () => {
    renderOverview([txn("t2", "Taxi", 500, "2026-11-03", "travel", { fundId: "h", fundName: "Holiday" })]);
    expect(dayCell(/^Tuesday 3 November/)).toHaveTextContent("£5");
    const chart = screen.getAllByRole("table", { name: "Spending by category" })[0];
    expect(within(chart).getByRole("row", { name: /Travel/ })).toHaveTextContent("Travel£5.00100%");
  });

  it("leaves a day with no expenses blank and marks today", () => {
    renderOverview();
    const empty = dayCell(/^Wednesday 4 November/);
    expect(empty).toHaveAccessibleName("Wednesday 4 November: no expenses");
    expect(empty).not.toHaveTextContent("£");
    expect(dayCell(/^Saturday 21 November/)).toHaveAttribute("aria-current", "date");
  });

  it("shows the window total; ‹ keeps the range and › stops at the month holding today", () => {
    renderOverview();
    expect(screen.getByRole("button", { name: "November 2026" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(screen.getAllByText("£29.49").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Spent in November").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Previous month" })).toHaveAttribute("href", "/expenses?range=month&month=2026-10");
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
  });

  it("in budget-period range (the default), names the period and steps by period", () => {
    renderOverview(standard, { over: { range: "period", window: PERIOD_WINDOW } });
    expect(screen.getByRole("button", { name: "25 Oct – 24 Nov" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Spent: where it came from" })).toHaveTextContent(/^Spent$/);
    expect(screen.getByRole("link", { name: "Previous budget" })).toHaveAttribute("href", "/expenses?month=2026-09");
  });

  it("the period button offers this and last budget with their dates, and this and last month (B6)", () => {
    renderOverview();
    fireEvent.click(screen.getByRole("button", { name: "November 2026" }));
    const sheet = screen.getByRole("dialog", { name: "Show spending for" });
    expect(within(sheet).getByRole("link", { name: /This budget.*25 Oct – 24 Nov/ })).toHaveAttribute("href", "/expenses");
    expect(within(sheet).getByRole("link", { name: /Last budget.*25 Sept? – 24 Oct/ })).toHaveAttribute("href", "/expenses?month=2026-09");
    expect(within(sheet).getByRole("link", { name: /November 2026.*This month/ })).toHaveAttribute("aria-current", "true");
    expect(within(sheet).getByRole("link", { name: /October 2026/ })).toHaveAttribute("href", "/expenses?range=month&month=2026-10");
    expect(within(sheet).queryByRole("button", { name: "Done" })).toBeNull();
  });

  it("with no expenses this month still renders the calendar, with an empty state under it", () => {
    renderOverview([txn("t0", "October shop", 1000, "2026-10-05", "food")]);
    expect(dayCell(/^Sunday 1 November/)).toBeInTheDocument();
    expect(screen.getByText("No expenses this month")).toBeInTheDocument();
  });

  it("lists the latest expenses under the calendar, newest first, under a ds day header per day", () => {
    renderOverview();
    const recent = screen.getByRole("region", { name: "Recent" });
    expect(within(recent).getByRole("heading", { name: "Tue 10 Nov" })).toBeInTheDocument();
    expect([...recent.querySelectorAll("[data-expense-row]")].map((r) => r.textContent)).toEqual([
      expect.stringContaining("Spotify"),
      expect.stringContaining("Tesco"),
      expect.stringContaining("Taxi"),
    ]);
    expect(within(recent).getByRole("link", { name: "See all" })).toHaveAttribute("href", "/expenses/all?range=month&month=2026-11");
  });

  it("Recent shows the newest six", () => {
    const many = Array.from({ length: 9 }, (_, i) => txn(`m${i}`, `Shop ${i + 1}`, 100, `2026-11-${String(10 + i).padStart(2, "0")}`, "food"));
    renderOverview(many);
    expect(screen.getByRole("region", { name: "Recent" }).querySelectorAll("[data-expense-row]")).toHaveLength(6);
  });
});

describe("Changing what's shown", () => {
  it("a new period closes the open day and starts back on Recent", () => {
    const { rerender } = renderOverview();
    fireEvent.click(dayCell(/^Tuesday 3 November/));
    expect(screen.queryByRole("region", { name: "Recent" })).toBeNull();
    rerender(<ExpensesOverview data={view(standard, { range: "period", window: PERIOD_WINDOW })} today={TODAY} initialView="calendar" />);
    expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument();
    expect(dayCell(/^Tuesday 3 November/)).toHaveAttribute("aria-pressed", "false");
  });

  it("an older budget's total reads Spent in this budget", () => {
    renderOverview(standard, { over: { range: "period", window: PERIOD_WINDOW, currentPeriodMonth: "2026-11" } });
    expect(screen.getByRole("button", { name: "Spent: where it came from" })).toHaveTextContent("Spent in this budget");
  });

  it("stripes a trip's days, only those inside the period shown", () => {
    const trip: Trip = { id: "t", name: "Taiwan", place: "Taipei", startDate: "2026-10-28", endDate: "2026-11-02", flag: null, budgetPence: null, fundId: null, leftoverHandledAt: null, budgetSetOn: null };
    render(<ExpensesOverview data={view(standard)} today={TODAY} initialView="calendar" trips={[trip]} />);
    const striped = [...document.querySelectorAll(".trip-stripes")].map((el) => el.getAttribute("aria-label") ?? "");
    expect(striped).toHaveLength(2);
    expect(striped[0]).toMatch(/^Sunday 1 November.*Taiwan trip/);
    expect(striped[1]).toMatch(/^Monday 2 November.*Taiwan trip/);
  });

  it("the comparison says Same as last when both totals match", () => {
    renderOverview([txn("a", "Tesco", 1000, "2026-11-03", "food"), txn("b", "Tesco", 1000, "2026-10-03", "food")], { initialView: "analytics" });
    expect(screen.getByText("Same as last")).toBeInTheDocument();
  });
});

describe("Day list", () => {
  function openDay(label = /^Tuesday 3 November/, title = "2 expenses") {
    fireEvent.click(dayCell(label));
    return screen.getByRole("region", { name: title });
  }

  it("tapping a day shows that day (B2), tapping it again goes back to Recent", () => {
    renderOverview();
    expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument();
    const day = openDay();
    expect(dayCell(/^Tuesday 3 November/)).toHaveAttribute("aria-pressed", "true");
    expect(within(day).getByRole("heading", { name: "Tue 3 Nov" })).toBeInTheDocument();
    expect(within(day).getByText("From Holiday")).toBeInTheDocument();
    fireEvent.click(dayCell(/^Tuesday 3 November/));
    expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument();
  });

  it('"Show recent" goes back from a day, and another day switches straight to it', () => {
    renderOverview();
    const day = openDay();
    fireEvent.click(dayCell(/^Tuesday 10 November/));
    expect(screen.getByRole("region", { name: "1 expense" })).toBeInTheDocument();
    expect(day).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show recent" }));
    expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument();
  });

  it("adds an expense on that day in a brand add row, and edits one, returning to this view", () => {
    renderOverview();
    const day = openDay();
    const add = within(day).getByRole("link", { name: "Add expense on Tue 3 Nov" });
    expect(add).toHaveAttribute("href", "/expenses/new?date=2026-11-03&returnTo=%2Fexpenses%3Frange%3Dmonth%26month%3D2026-11");
    expect(within(add).getByText("Add expense on Tue 3 Nov")).toHaveClass("text-accent-fg");
    expect(within(day).getByRole("link", { name: /Taxi/ })).toHaveAttribute("href", "/expenses/t2?returnTo=%2Fexpenses%3Frange%3Dmonth%26month%3D2026-11");
  });

  it("a day with 9 expenses shows 6 and Show 3 more, which shows the rest", () => {
    const busy = Array.from({ length: 9 }, (_, i) => txn(`b${i}`, `Stall ${i + 1}`, 100, "2026-11-05", "food"));
    renderOverview(busy);
    const day = openDay(/^Thursday 5 November/, "9 expenses");
    expect(within(day).getAllByRole("link", { name: /Stall/ })).toHaveLength(6);
    fireEvent.click(within(day).getByRole("button", { name: "Show 3 more" }));
    expect(within(day).getAllByRole("link", { name: /Stall/ })).toHaveLength(9);
  });

  it("a day with 7 expenses shows all 7 and no Show more", () => {
    const seven = Array.from({ length: 7 }, (_, i) => txn(`b${i}`, `Stall ${i + 1}`, 100, "2026-11-05", "food"));
    renderOverview(seven);
    const day = openDay(/^Thursday 5 November/, "7 expenses");
    expect(within(day).getAllByRole("link", { name: /Stall/ })).toHaveLength(7);
    expect(within(day).queryByRole("button", { name: /more$/ })).toBeNull();
  });

  it("an empty day says No expenses and offers to add one (B13)", () => {
    renderOverview();
    const day = openDay(/^Wednesday 4 November/, "No expenses");
    expect(within(day).getByRole("link", { name: "Add expense on Wed 4 Nov" })).toBeInTheDocument();
  });

  it("a payment added on its due day is an ordinary row: Automatic under the amount, nothing to check (R38a)", () => {
    renderOverview();
    const tile = screen.getByRole("button", { name: /^Tuesday 10 November/ });
    expect(tile).not.toHaveTextContent("!");
    expect(tile.getAttribute("aria-label")).not.toMatch(/check/i);
    const day = openDay(/^Tuesday 10 November/, "1 expense");
    expect(within(day).queryByRole("button", { name: /^Delete|check/i })).toBeNull();
    const row = within(day).getByRole("link", { name: /Spotify/ });
    expect(within(row).getByText("Automatic")).toHaveClass("text-caption", "text-muted");
    expect(within(row).getByText("Music")).toBeInTheDocument();
    expect(day).not.toHaveTextContent(/unchecked/i);
  });
});

describe("Analytics", () => {
  it("toggling to analytics shows the chart and the period, and records the view in the URL", () => {
    renderOverview();
    fireEvent.click(screen.getByRole("radio", { name: "Analytics" }));
    expect(screen.getByRole("tabpanel", { name: "Analytics" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.queryByRole("searchbox", { name: "Search expenses" })).toBeNull();
    expect(window.location.search).toBe("?range=month&month=2026-11&view=analytics");
  });

  it("each category keeps its own colour in the chart's list, whatever its rank", () => {
    renderOverview(standard, { initialView: "analytics", over: { categories: categories.map((c) => (c.id === "travel" ? { ...c, colour: "7" } : c)) } });
    const row = within(screen.getByRole("list", { name: "Categories" })).getByText("Travel").closest("li")!;
    expect(row.querySelector(".text-chart-7")).not.toBeNull();
  });

  it("lists categories largest first with their expense count, amount and share", () => {
    renderOverview(standard, { initialView: "analytics" });
    const list = screen.getByRole("list", { name: "Categories" });
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Groceries1 expense · 42%£12.50£2.50 more",
      "Music1 expense · 41%£11.99Not last time",
      "Travel" + "From Holiday · 17%£5.00Not last time",
    ]);
  });

  it("tapping a category focuses it: the ring's centre shows its name, amount and share; tapping again goes back", () => {
    renderOverview(standard, { initialView: "analytics" });
    const list = screen.getByRole("list", { name: "Categories" });
    const music = within(list).getByRole("button", { name: /Music/ });
    expect(music).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(music);
    expect(music).toHaveAttribute("aria-pressed", "true");
    const centre = document.querySelector("[data-donut-centre]")!;
    expect(centre).toHaveTextContent("Music");
    expect(centre).toHaveTextContent("£11.99");
    expect(centre).toHaveTextContent("41% of spending");
    expect(within(list).getByRole("button", { name: /Groceries/ }).parentElement).toHaveClass("opacity-45");
    fireEvent.click(music);
    expect(music).toHaveAttribute("aria-pressed", "false");
    expect(document.querySelector("[data-donut-centre]")).not.toHaveTextContent("41% of spending");
    expect(document.querySelector("[data-donut-centre]")).toHaveTextContent("£29.49");
  });

  it("tapping a slice of the ring focuses the same category as its row", () => {
    const { container } = renderOverview(standard, { initialView: "analytics" });
    fireEvent.click(container.querySelector('[data-slice="music"]')!);
    expect(within(screen.getByRole("list", { name: "Categories" })).getByRole("button", { name: /Music/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("folds the categories past the eighth into one Other row, matching the donut", () => {
    const many = ["food", "music", "travel"].map((c, i) => txn(`m${i}`, c, 9000 - i * 1000, "2026-11-02", c));
    const extra = [
      { id: "c4", name: "Gifts", kind: "want" as const },
      { id: "c5", name: "Bills", kind: "need" as const },
      { id: "c6", name: "Books", kind: "want" as const },
      { id: "c7", name: "Pets", kind: "want" as const },
      { id: "c8", name: "Garden", kind: "want" as const },
      { id: "c9", name: "Kids", kind: "need" as const },
      { id: "c10", name: "Car", kind: "need" as const },
    ];
    const txns = [
      ...many,
      ...extra.map((c, i) => ({ ...txn(`e${i}`, c.name, 500 - i * 50, "2026-11-02", "food"), categoryId: c.id, categoryName: c.name })),
    ];
    renderOverview(txns, { initialView: "analytics", over: { categories: [...categories, ...extra] } });
    const rows = within(screen.getByRole("list", { name: "Categories" })).getAllByRole("listitem");
    expect(rows).toHaveLength(9);
    const other = rows[8];
    expect(other).toHaveTextContent(/^Other/);
    expect(other).toHaveTextContent("Kids, Car");
    expect(other).toHaveTextContent("£4.50");
    const chart = screen.getAllByRole("table", { name: "Spending by category" })[0];
    expect(within(chart).getByRole("row", { name: /Other/ })).toHaveTextContent("Other£4.50");
  });

});

describe("All expenses", () => {
  const renderAll = (transactions = standard, over: Partial<ExpensesView> = {}) =>
    render(<AllExpenses data={view(transactions, over)} today={TODAY} />);

  it("has a back link and the period picker, both for the same period", () => {
    renderAll(standard, { range: "period", window: PERIOD_WINDOW });
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/expenses?month=2026-10");
    expect(screen.getByRole("link", { name: "Previous budget" })).toHaveAttribute("href", "/expenses/all?month=2026-09");
  });

  it("with nothing in the period, the period card says so and offers Add expense (B12)", () => {
    renderAll([]);
    expect(screen.getByText("No expenses yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add expense" })).toHaveAttribute("href", expect.stringContaining("/expenses/new"));
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("clears the search and filter when the month changes", () => {
    const { rerender } = renderAll();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search expenses" }), { target: { value: "spot" } });
    rerender(
      <AllExpenses
        data={view(standard, { window: { month: "2026-10", current: NOVEMBER.previous, previous: { start: "2026-09-01", end: "2026-09-30", nextStart: "2026-10-01" } } })}
        today={TODAY}
      />,
    );
    expect(screen.getByRole("searchbox", { name: "Search expenses" })).toHaveValue("");
  });

  it("groups the transaction list by date, newest first, with the day total", () => {
    renderAll();
    const list = screen.getByRole("region", { name: "Transactions" });
    expect(within(list).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Tue 10 Nov", "Tue 3 Nov"]);
    expect(within(list).getByText("£17.50")).toBeInTheDocument();
  });

  it('search "spot" filters the list to Spotify', () => {
    renderAll();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search expenses" }), { target: { value: "spot" } });
    const list = screen.getByRole("region", { name: "Transactions" });
    expect(within(list).getAllByRole("link").map((a) => a.textContent)).toEqual([expect.stringContaining("Spotify")]);
  });

  it("the category filter narrows the list", () => {
    renderAll();
    fireEvent.click(screen.getByRole("button", { name: "Travel" }));
    const list = screen.getByRole("region", { name: "Transactions" });
    expect(within(list).getAllByRole("link").map((a) => a.textContent)).toEqual([expect.stringContaining("Taxi")]);
  });

  it("says so when nothing matches", () => {
    renderAll();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search expenses" }), { target: { value: "zzz" } });
    expect(screen.getByText("No expenses match")).toBeInTheDocument();
  });
});

describe("Paid with", () => {
  const lunch = txn("c1", "Lunch", 440, "2026-11-03", "food", { paidWith: "cash", cash: { currency: "THB", amount: 20000 } });

  it("a cash expense's row says Cash and the local amount", () => {
    render(<AllExpenses data={view([lunch, ...standard])} today={TODAY} />);
    expect(screen.getByRole("link", { name: /Lunch/ })).toHaveTextContent("Cash ฿200.00");
  });

  it("the transactions can be narrowed to card or cash", () => {
    render(<AllExpenses data={view([lunch, ...standard])} today={TODAY} />);
    fireEvent.click(screen.getByRole("button", { name: "Cash" }));
    const list = screen.getByRole("region", { name: "Transactions" });
    expect(within(list).getAllByRole("link")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Card" }));
    expect(screen.queryByRole("link", { name: /Lunch/ })).not.toBeInTheDocument();
  });
});

describe("Analytics: Everything or Budget only (B7e, B7f, B7g, B8, R136)", () => {
  // B7e's budget: 24 Nov – 23 Dec, compared with 24 Oct – 23 Nov.
  const japan = { kind: "trip" as const, fundId: "f-japan", name: "Japan" };
  const emergency = { kind: "fund" as const, fundId: "f-em", name: "Emergency savings" };
  const B7E = {
    range: "period" as const,
    window: {
      month: "2026-11",
      current: { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" },
      previous: { start: "2026-10-24", end: "2026-11-23", nextStart: "2026-11-24" },
    },
    currentPeriodMonth: "2026-11",
    payContext: { pay: monthlyOn(24), holidays: [], stored: [] },
    incomePence: 428623,
  };
  const b7e = [
    txn("g1", "Waitrose", 31243, "2026-12-02", "food"),
    txn("j1", "Hotel", 21240, "2026-12-05", "travel", { fundId: "f-japan", fundName: "Japan", source: japan }),
    txn("m1", "Spotify", 6200, "2026-12-06", "music"),
    txn("m2", "Concert", 10000, "2026-12-07", "music", { fundId: "f-em", fundName: "Emergency savings", source: emergency }),
    txn("g0", "Tesco", 27233, "2026-11-02", "food"),
    txn("m0", "Spotify", 4800, "2026-11-03", "music"),
  ];
  const renderB7e = (initialScope?: "everything" | "budget") =>
    render(<ExpensesOverview data={view(b7e, B7E)} today="2026-12-10" initialView="analytics" initialScope={initialScope} />);
  const centre = () => document.querySelector("[data-donut-centre]")!;
  const rows = () => within(screen.getByRole("list", { name: "Categories" })).getAllByRole("listitem").map((li) => li.textContent);

  beforeEach(() => {
    document.cookie = "analytics-scope=; path=/; max-age=0";
  });

  it("defaults to Everything: the total Expenses shows as Spent, each category with its source and its change since last", () => {
    renderB7e();
    expect(centre()).toHaveTextContent("Spent this budget£686.83£366.50 more than last");
    expect(screen.getByText("Compared with 24 Oct – 23 Nov")).toBeInTheDocument();
    const card = screen.getByRole("region", { name: "Categories" });
    expect(within(card).getByRole("heading", { name: "Categories" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Everything" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(rows()).toEqual([
      "Groceries1 expense · 45%£312.43£40.10 more",
      "Travel" + "From Japan trip · 31%£212.40Not last time",
      "Music£100.00 from savings · 24%£162.00£114.00 more",
    ]);
  });

  it("the change is amber for more, green for less, grey for Same and Not last time", () => {
    renderB7e();
    expect(screen.getByText("£40.10 more")).toHaveClass("text-warning-fg");
    expect(screen.getByText("Not last time")).toHaveClass("text-muted");
  });

  it("Everything ⌄ opens Count spending from; Budget only drops trip and fund money, and is remembered", () => {
    renderB7e();
    fireEvent.click(screen.getByRole("button", { name: "Everything" }));
    const sheet = screen.getByRole("dialog", { name: "Count spending from" });
    expect(within(sheet).getByRole("radio", { name: /^Everything\s*£686\.83 · includes trips and funds/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("radio", { name: /^Budget only\s*£374\.43 · what Left to spend counts/ }));
    expect(screen.queryByRole("dialog", { name: "Count spending from" })).toBeNull();
    expect(centre()).toHaveTextContent("From your budget£374.43£54.10 more than last");
    expect(rows()).toEqual(["Groceries1 expense · 83%£312.43£40.10 more", "Music1 expense · 17%£62.00£14.00 more"]);
    expect(screen.getByRole("button", { name: "Budget only" })).toBeInTheDocument();
    expect(document.cookie).toContain("analytics-scope=budget");
  });

  it("opens on Budget only when that was the choice", () => {
    renderB7e("budget");
    expect(centre()).toHaveTextContent("From your budget£374.43");
  });

  it("a focused category shows its share of what's shown (B8)", () => {
    renderB7e();
    fireEvent.click(within(screen.getByRole("list", { name: "Categories" })).getByRole("button", { name: /Music/ }));
    expect(centre()).toHaveTextContent("24% of spending");
    expect(screen.getByText("Compared with 24 Oct – 23 Nov")).toBeInTheDocument();
  });

  it("no comparison on a first budget", () => {
    render(<ExpensesOverview data={view(b7e.filter((t) => t.date >= "2026-11-24"), B7E)} today="2026-12-10" initialView="analytics" />);
    expect(centre()).not.toHaveTextContent("than last");
    expect(screen.queryByText(/^Compared with/)).toBeNull();
    expect(rows()[0]).toBe("Groceries1 expense · 45%£312.43");
  });
});

describe("Spent ⓘ: where the money came from (FX4, FX4s, R135)", () => {
  const PERIOD = {
    range: "period" as const,
    window: {
      month: "2026-11",
      current: { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" },
      previous: { start: "2026-10-24", end: "2026-11-23", nextStart: "2026-11-24" },
    },
    currentPeriodMonth: "2026-11",
    payContext: { pay: monthlyOn(24), holidays: [], stored: [] },
  };
  const txns = [
    txn("b1", "Rent", 152925, "2026-12-01", "food"),
    txn("j1", "Hotel", 21240, "2026-12-05", "travel", { fundId: "f-japan", fundName: "Japan", source: { kind: "trip", fundId: "f-japan", name: "Japan" } }),
    txn("e1", "Vet", 10000, "2026-12-07", "music", { fundId: "f-em", fundName: "Emergency savings", source: { kind: "fund", fundId: "f-em", name: "Emergency savings" } }),
    txn("old", "Old trip", 999, "2026-11-01", "travel", { fundId: "f-old", fundName: "Old", source: { kind: "fund", fundId: "f-old", name: "Old" } }),
  ];

  it("Spent ⓘ opens a sheet that splits the total by source and adds up to Spent", () => {
    render(<ExpensesOverview data={view(txns, PERIOD)} today="2026-12-10" initialView="calendar" />);
    expect(document.querySelector("[data-spent-total]")).toHaveTextContent("£1,841.65");
    fireEvent.click(screen.getByRole("button", { name: "Spent: where it came from" }));
    const sheet = screen.getByRole("dialog", { name: "Spent £1,841.65" });
    expect(within(sheet).getByText("24 Nov – 23 Dec, by where the money came from.")).toBeInTheDocument();
    expect(within(sheet).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "From your budgetCounts in Left to spend£1,529.25",
      "From Japan tripIts own money, on the trip page£212.40",
      "From Emergency savingsTaken out of the fund£100.00",
      "Total£1,841.65",
    ]);
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog", { name: "Spent £1,841.65" })).toBeNull();
  });

  it("two funds with the same name are two rows", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const twins = [
      txn("r1", "Boiler", 30000, "2026-12-03", "food", { fundId: "f-a", fundName: "Rainy day", source: { kind: "fund", fundId: "f-a", name: "Rainy day" } }),
      txn("r2", "Roof", 20000, "2026-12-04", "food", { fundId: "f-b", fundName: "Rainy day", source: { kind: "fund", fundId: "f-b", name: "Rainy day" } }),
    ];
    render(<ExpensesOverview data={view(twins, PERIOD)} today="2026-12-10" initialView="calendar" />);
    fireEvent.click(screen.getByRole("button", { name: "Spent: where it came from" }));
    expect(within(screen.getByRole("dialog")).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "From Rainy dayTaken out of the fund£300.00",
      "From Rainy dayTaken out of the fund£200.00",
      "Total£500.00",
    ]);
    // React warns when two rows share a key.
    expect(error.mock.calls.map((c) => c.map(String).join(" ")).filter((c) => c.includes("same key"))).toEqual([]);
    error.mockRestore();
  });

  it("a row shows only when money came from there", () => {
    render(<ExpensesOverview data={view(txns.slice(0, 1), PERIOD)} today="2026-12-10" initialView="calendar" />);
    fireEvent.click(screen.getByRole("button", { name: "Spent: where it came from" }));
    expect(within(screen.getByRole("dialog")).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "From your budgetCounts in Left to spend£1,529.25",
      "Total£1,529.25",
    ]);
  });
});

describe("Needs and wants (B7a) and nothing spent (B11)", () => {
  it("measures needs and wants against the budget's income, with the guide and a tip", () => {
    renderOverview(standard, { initialView: "analytics", over: { range: "period", window: PERIOD_WINDOW, incomePence: 10000 } });
    const card = screen.getByRole("region", { name: "Needs and wants" });
    expect(card).toHaveTextContent("of £100.00 income");
    expect(within(card).getByRole("heading", { name: "Needs" })).toBeInTheDocument();
    expect(card).toHaveTextContent("13% · Groceries");
    expect(card).toHaveTextContent("Guide: up to 50%");
    // Budget spending only (B7e): the Taxi paid from the Holiday fund isn't a want here.
    expect(card).toHaveTextContent("12% · Music");
    expect(card).not.toHaveTextContent("Travel");
    expect(card).toHaveTextContent("You're well inside both.");
  });

  it("with nothing spent shows the empty ring, Nothing spent yet and Add expense", () => {
    renderOverview([], { initialView: "analytics" });
    expect(screen.getByText("Nothing spent yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add expense" })).toHaveAttribute("href", expect.stringContaining("/expenses/new"));
    expect(screen.queryByRole("region", { name: "Needs and wants" })).toBeNull();
  });
});

describe("Trips panel", () => {
  const taiwan = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", place: "Taipei", startDate: "2026-12-01", endDate: "2026-12-15", flag: null, budgetPence: null, fundId: null, leftoverHandledAt: null, budgetSetOn: null };

  it("lists the latest trips with a link to all of them", () => {
    render(<ExpensesOverview data={view(standard)} today={TODAY} initialView="calendar" trips={[taiwan]} />);
    const panel = screen.getByRole("region", { name: "Trips" });
    expect(within(panel).getByRole("link", { name: /Taiwan/ })).toHaveAttribute("href", `/expenses/trips/${taiwan.id}`);
    expect(within(panel).getByRole("link", { name: "All trips" })).toHaveAttribute("href", "/expenses/trips");
  });

  it("is left out with no trips", () => {
    renderOverview();
    expect(screen.queryByRole("region", { name: "Trips" })).not.toBeInTheDocument();
  });
});
