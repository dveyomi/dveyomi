import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExpenseTxn, ExpensesView } from "@/lib/data/expenses";

const actions = vi.hoisted(() => ({ removeExpenseAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/actions", () => actions);
const recurringActions = vi.hoisted(() => ({ confirmOccurrenceAction: vi.fn() }));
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
    unchecked: false,
    paidWith: "card",
    cash: null,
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
  txn("t3", "Spotify", 1199, "2026-11-10", "music", { unchecked: true }),
  txn("t1", "Tesco", 1250, "2026-11-03", "food"),
  txn("t2", "Taxi", 500, "2026-11-03", "travel", { fundId: "holiday", fundName: "Holiday" }),
  txn("t0", "October shop", 1000, "2026-10-05", "food"),
];

function view(transactions: ExpenseTxn[], over: Partial<ExpensesView> = {}): ExpensesView {
  return { range: "month", window: NOVEMBER, currentPeriodMonth: "2026-10", transactions, categories, ...over };
}

function renderOverview(transactions = standard, opts: { initialView?: "calendar" | "analytics"; over?: Partial<ExpensesView> } = {}) {
  return render(
    <ExpensesOverview data={view(transactions, opts.over)} today={TODAY} initialView={opts.initialView ?? "calendar"} />,
  );
}

const dayCell = (label: RegExp) => screen.getByRole("button", { name: label });
/** The element whose whole text is exactly `text` (text split across child elements included). */
const byText = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text && ![...el.children].some((child) => child.textContent === text);
const comparison = (unit = "month") => screen.getByRole("region", { name: `Compared with last ${unit}` });

beforeEach(() => {
  actions.removeExpenseAction.mockReset();
  router.push.mockReset();
  router.refresh.mockReset();
  window.history.replaceState(null, "", "/expenses");
});

describe("Calendar", () => {
  it("shows a day's total in its cell in whole pounds (1250 + 500 shows £18), and says the exact £17.50", () => {
    renderOverview();
    const cell = dayCell(/^Tuesday 3 November/);
    // The phone label itself (the desktop one sits beside it, hidden under 768px).
    expect(cell.querySelector("[data-amount='phone']")).toHaveTextContent(/^£18$/);
    expect(cell).toHaveAccessibleName("Tuesday 3 November: £17.50 spent, 2 expenses");
  });

  it("counts a fund-paid expense in the day total and in the category chart", () => {
    renderOverview([txn("t2", "Taxi", 500, "2026-11-03", "travel", { fundId: "h", fundName: "Holiday" })]);
    expect(dayCell(/^Tuesday 3 November/)).toHaveTextContent("£5.00");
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

  it("shows the window total and month arrows that keep the range", () => {
    renderOverview();
    expect(screen.getByRole("button", { name: "November 2026" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(screen.getAllByText("£29.49").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Previous month" })).toHaveAttribute("href", "/expenses?month=2026-10");
    expect(screen.getByRole("link", { name: "Next month" })).toHaveAttribute("href", "/expenses?month=2026-12");
  });

  it("in budget-period range, names the period and steps by period", () => {
    renderOverview(standard, {
      over: {
        range: "period",
        window: {
          month: "2026-10",
          current: { start: "2026-10-25", end: "2026-11-24", nextStart: "2026-11-25" },
          previous: { start: "2026-09-25", end: "2026-10-24", nextStart: "2026-10-25" },
        },
      },
    });
    expect(screen.getByRole("button", { name: "25 Oct – 24 Nov" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Previous period" })).toHaveAttribute(
      "href",
      "/expenses?range=period&month=2026-09",
    );
  });

  it("the period button offers this and last budget and this and last month", () => {
    renderOverview();
    expect(screen.queryByRole("radiogroup", { name: "Show" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "November 2026" }));
    const sheet = screen.getByRole("dialog", { name: "Show spending for" });
    expect(within(sheet).getByRole("link", { name: /This budget/ })).toHaveAttribute("href", "/expenses?range=period");
    expect(within(sheet).getByRole("link", { name: /Last budget/ })).toHaveAttribute("href", "/expenses?range=period&month=2026-09");
    expect(within(sheet).getByRole("link", { name: /November 2026/ })).toHaveAttribute("aria-current", "true");
    expect(within(sheet).getByRole("link", { name: /October 2026/ })).toHaveAttribute("href", "/expenses?month=2026-10");
  });

  it("with no expenses this month still renders the calendar, with an empty state under it", () => {
    renderOverview([txn("t0", "October shop", 1000, "2026-10-05", "food")]);
    expect(dayCell(/^Sunday 1 November/)).toBeInTheDocument();
    expect(screen.getByText("No expenses this month")).toBeInTheDocument();
  });

  it("lists the latest expenses under the calendar, newest first, under a heading per day", () => {
    renderOverview();
    const recent = screen.getByRole("region", { name: "Recent" });
    expect(within(recent).getByRole("group", { name: "Tue 10 Nov" })).toBeInTheDocument();
    expect(within(recent).getAllByRole("listitem").map((li) => within(li).getAllByRole("link")[0].textContent)).toEqual([
      expect.stringContaining("Spotify"),
      expect.stringContaining("Tesco"),
      expect.stringContaining("Taxi"),
    ]);
  });
});

describe("Day list", () => {
  function openDay(label = /^Tuesday 3 November/) {
    fireEvent.click(dayCell(label));
    return screen.getByRole("region", { name: label });
  }

  it("Recent shows the newest five; tapping a day shows that day, tapping it again goes back", () => {
    renderOverview();
    expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument();
    const day = openDay();
    expect(dayCell(/^Tuesday 3 November/)).toHaveAttribute("aria-pressed", "true");
    expect(within(day).getByText("Travel · from Holiday")).toBeInTheDocument();
    expect(within(day).getByText("2 expenses")).toBeInTheDocument();
    expect(within(day).getByText("£17.50")).toBeInTheDocument();
    fireEvent.click(dayCell(/^Tuesday 3 November/));
    expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument();
  });

  it('"Show recent" goes back from a day, and another day switches straight to it', () => {
    renderOverview();
    const day = openDay();
    fireEvent.click(dayCell(/^Tuesday 10 November/));
    expect(screen.getByRole("region", { name: /^Tuesday 10 November/ })).toBeInTheDocument();
    expect(day).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show recent" }));
    expect(screen.getByRole("region", { name: "Recent" })).toBeInTheDocument();
  });

  it("adds an expense on that day and edits one, returning to this view", () => {
    renderOverview();
    const day = openDay();
    expect(within(day).getByRole("link", { name: "Add expense on Tuesday 3 November" })).toHaveAttribute(
      "href",
      "/expenses/new?date=2026-11-03&returnTo=%2Fexpenses%3Fmonth%3D2026-11",
    );
    expect(within(day).getByRole("link", { name: /Taxi/ })).toHaveAttribute("href", "/expenses/t2?returnTo=%2Fexpenses%3Fmonth%3D2026-11");
  });

  it("the add row is laid out exactly like an expense row, so the spacing matches", () => {
    renderOverview();
    const day = openDay();
    const add = within(day).getByRole("link", { name: "Add expense on Tuesday 3 November" });
    const expense = within(day).getByRole("link", { name: /Taxi/ });
    expect(add.className).toBe(expense.className);
  });

  it("a day with 9 expenses shows 6 and Show 3 more, which shows the rest", () => {
    const busy = Array.from({ length: 9 }, (_, i) => txn(`b${i}`, `Stall ${i + 1}`, 100, "2026-11-05", "food"));
    renderOverview(busy);
    const day = openDay(/^Thursday 5 November/);
    expect(within(day).getAllByRole("link", { name: /Stall/ })).toHaveLength(6);
    fireEvent.click(within(day).getByRole("button", { name: "Show 3 more" }));
    expect(within(day).getAllByRole("link", { name: /Stall/ })).toHaveLength(9);
  });

  it("a day with 7 expenses shows all 7 and no Show more", () => {
    const seven = Array.from({ length: 7 }, (_, i) => txn(`b${i}`, `Stall ${i + 1}`, 100, "2026-11-05", "food"));
    renderOverview(seven);
    const day = openDay(/^Thursday 5 November/);
    expect(within(day).getAllByRole("link", { name: /Stall/ })).toHaveLength(7);
    expect(within(day).queryByRole("button", { name: /more$/ })).toBeNull();
  });

  it("an empty day says so and offers to add one", () => {
    renderOverview();
    const day = openDay(/^Wednesday 4 November/);
    expect(within(day).getByText("Nothing spent on Wed 4 Nov")).toBeInTheDocument();
    expect(within(day).getByRole("link", { name: "Add expense on Wednesday 4 November" })).toBeInTheDocument();
  });

  it("See all expenses opens the full list for the same period", () => {
    renderOverview(standard, { over: { range: "period", window: PERIOD_WINDOW } });
    expect(screen.getByRole("link", { name: "See all expenses" })).toHaveAttribute("href", "/expenses/all?range=period&month=2026-10");
  });

  it("a day's rows have no delete buttons: deleting happens in the edit form", () => {
    renderOverview();
    const day = openDay();
    expect(within(day).queryByRole("button", { name: /^Delete/ })).toBeNull();
    expect(within(day).getByRole("link", { name: /Taxi/ })).toHaveAttribute("href", expect.stringMatching(/^\/expenses\/t2/));
  });

  it('"Mark as checked" on an unchecked expense confirms it and refreshes', async () => {
    recurringActions.confirmOccurrenceAction.mockReset().mockResolvedValue({});
    renderOverview();
    const day = openDay(/^Tuesday 10 November/);
    expect(within(day).getByText("unchecked")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(day).getByRole("button", { name: "Mark Spotify as checked" }));
    });
    expect(recurringActions.confirmOccurrenceAction).toHaveBeenCalledWith("t3");
    expect(within(day).queryByText("unchecked")).not.toBeInTheDocument();
  });
});

describe("Analytics", () => {
  it("toggling to analytics shows the chart and the period, and records the view in the URL", () => {
    renderOverview();
    fireEvent.click(screen.getByRole("tab", { name: "Analytics" }));
    expect(screen.getByRole("tabpanel", { name: "Analytics" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.queryByRole("searchbox", { name: "Search expenses" })).toBeNull();
    expect(window.location.search).toBe("?month=2026-11&view=analytics");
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
      "Groceries1 expense£12.5042%",
      "Music1 expense£11.9941%",
      "Travel1 expense£5.0017%",
    ]);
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

  it("tapping a row focuses that category: centre shows it, its slice thickens, the rest fade (board 10f)", () => {
    const { container } = renderOverview(standard, { initialView: "analytics" });
    const list = screen.getByRole("list", { name: "Categories" });
    const music = within(list).getByRole("button", { name: /Music/ });
    expect(music).toHaveAttribute("aria-pressed", "false");
    expect(within(list).queryAllByRole("link")).toHaveLength(0);
    const url = window.location.href;

    fireEvent.click(music);
    expect(music).toHaveAttribute("aria-pressed", "true");
    const hole = container.querySelector("[data-donut-hole]")!;
    expect(hole).toHaveTextContent("Music£11.9941% of spending");
    expect(container.querySelector('[data-slice="music"]')).toHaveAttribute("data-selected", "true");
    expect(container.querySelector('[data-slice="food"]')).toHaveClass("opacity-25");
    expect(music.closest("li")).not.toHaveClass("opacity-45");
    expect(within(list).getByRole("button", { name: /Groceries/ }).closest("li")).toHaveClass("opacity-45");
    expect(window.location.href, "stays on Analytics").toBe(url);
  });

  it("tapping the focused row again shows the total", () => {
    const { container } = renderOverview(standard, { initialView: "analytics" });
    const music = within(screen.getByRole("list", { name: "Categories" })).getByRole("button", { name: /Music/ });
    fireEvent.click(music);
    fireEvent.click(music);
    expect(music).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector("[data-donut-hole]")).toHaveTextContent("Spent in November£29.493 categories");
    expect(container.querySelector(".opacity-25")).toBeNull();
  });

  it("tapping a slice focuses its category, and another slice moves the focus", () => {
    const { container } = renderOverview(standard, { initialView: "analytics" });
    fireEvent.click(container.querySelector('[data-slice="travel"]')!);
    const list = screen.getByRole("list", { name: "Categories" });
    expect(within(list).getByRole("button", { name: /Travel/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(container.querySelector('[data-slice="food"]')!);
    expect(within(list).getByRole("button", { name: /Travel/ })).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector("[data-donut-hole]")).toHaveTextContent(/^Groceries£12\.50/);
  });

});

describe("All expenses", () => {
  const renderAll = (transactions = standard, over: Partial<ExpensesView> = {}) =>
    render(<AllExpenses data={view(transactions, over)} today={TODAY} />);

  it("has a back link and the period picker, both for the same period", () => {
    renderAll(standard, { range: "period", window: PERIOD_WINDOW });
    expect(screen.getByRole("link", { name: "Back to Expenses" })).toHaveAttribute("href", "/expenses?range=period&month=2026-10");
    expect(screen.getByRole("link", { name: "Previous period" })).toHaveAttribute("href", "/expenses/all?range=period&month=2026-09");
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
    const groups = within(screen.getByRole("region", { name: "Transactions" })).getAllByRole("group");
    expect(groups.filter((g) => g.closest("section")).map((g) => g.getAttribute("aria-label"))).toEqual(["Tue 10 Nov", "Tue 3 Nov"]);
    expect(within(groups[1]).getByText("£17.50")).toBeInTheDocument();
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

describe("Comparison", () => {
  it("with no previous expenses shows an empty state and no percentage", () => {
    renderOverview(standard.filter((t) => t.date >= "2026-11-01"));
    expect(within(comparison()).getByText("No previous month to compare yet")).toBeInTheDocument();
    expect(comparison()).not.toHaveTextContent("%");
  });

  it("more spending: money and percent difference, in the danger tone", () => {
    renderOverview([txn("a", "A", 22000, "2026-11-02", "food"), txn("b", "B", 10000, "2026-10-02", "food")]);
    const line = within(comparison()).getByText(byText("£120.00 more than last month"));
    expect(line).toHaveClass("text-danger-fg");
    expect(comparison()).toHaveTextContent("+120%");
  });

  it("less spending: in the positive tone, and -0% reads 0%", () => {
    renderOverview([txn("a", "A", 10000, "2026-11-02", "food"), txn("b", "B", 10003, "2026-10-02", "food")]);
    const line = within(comparison()).getByText(byText("£0.03 less than last month"));
    expect(line).toHaveClass("text-positive-fg");
    expect(comparison()).toHaveTextContent("0%");
    expect(comparison()).not.toHaveTextContent("-0%");
  });

  it("a month that hasn't started compares nothing yet", () => {
    renderOverview([txn("b", "B", 10000, "2026-11-02", "food")], {
      over: {
        window: {
          month: "2026-12",
          current: { start: "2026-12-01", end: "2026-12-31", nextStart: "2027-01-01" },
          previous: NOVEMBER.current,
        },
      },
    });
    expect(within(comparison()).getByText("This month hasn't started yet")).toBeInTheDocument();
    expect(comparison()).not.toHaveTextContent("%");
  });

  it("in budget-period range keeps the period wording, and with no previous expenses shows its empty state", () => {
    renderOverview([txn("a", "A", 22000, "2026-11-02", "food")], { over: { range: "period", window: PERIOD_WINDOW } });
    expect(within(comparison("period")).getByText("No previous period to compare yet")).toBeInTheDocument();
    expect(comparison("period")).not.toHaveTextContent("%");
  });

  it("in budget-period range: £120.00 more than last period", () => {
    renderOverview([txn("a", "A", 22000, "2026-10-26", "food"), txn("b", "B", 10000, "2026-09-26", "food")], {
      over: { range: "period", window: PERIOD_WINDOW },
    });
    expect(within(comparison("period")).getByText(byText("£120.00 more than last period"))).toHaveClass("text-danger-fg");
  });

  it("the same: neutral", () => {
    renderOverview([txn("a", "A", 10000, "2026-11-02", "food"), txn("b", "B", 10000, "2026-10-02", "food")]);
    const line = within(comparison()).getByText("Same as last month");
    expect(line).not.toHaveClass("text-danger-fg");
    expect(line).not.toHaveClass("text-positive-fg");
  });
});

describe("Trips panel", () => {
  const taiwan = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", place: "Taipei", startDate: "2026-12-01", endDate: "2026-12-15" };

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
