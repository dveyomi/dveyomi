import { act, fireEvent, render, screen } from "@testing-library/react";
import { use, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expenseWindow, monthlyOn } from "@/lib/calc";
import type { ExpenseTxn, ExpensesView } from "@/lib/data/expenses";

vi.mock("@/app/(app)/expenses/actions", () => ({ removeExpenseAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/recurring/actions", () => ({ addEarlyAction: vi.fn(), skipDateAction: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
// Outside Next there is no router to follow a Link: call onNavigate on a click, as the real one does.
vi.mock("next/link", () => ({
  default: ({ onNavigate, onClick, children, ...rest }: React.ComponentProps<"a"> & { onNavigate?: (e: { preventDefault: () => void }) => void }) => (
    <a
      {...rest}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
        onNavigate?.({ preventDefault: () => {} });
      }}
    >
      {children}
    </a>
  ),
}));

import { AllExpenses } from "./AllExpenses";
import { ExpensesOverview } from "./ExpensesOverview";

const TODAY = "2026-12-25";
const pay = monthlyOn(24);

function view(month: string, pence: number): ExpensesView {
  const window = expenseWindow("period", month, pay, [], TODAY, []);
  const txn = {
    id: month, name: `Shop ${month}`, amountPence: pence, date: window.current.start, categoryId: "food", categoryName: "Groceries", categoryKind: "need",
    fundId: null, fundName: null, automatic: false, paidWith: "card", cash: null, source: { kind: "budget" },
  } as ExpenseTxn;
  return { range: "period", window, currentPeriodMonth: "2026-12", payContext: { pay, holidays: [], stored: [] }, incomePence: null, transactions: [txn], categories: [{ id: "food", name: "Groceries", kind: "need" }] };
}

/** Stands in for the router: a push loads the next view, which arrives when the test says so. */
function setup(Screen: typeof AllExpenses | typeof ExpensesOverview, extra = {}) {
  let arrive: (v: ExpensesView) => void = () => {};
  function App() {
    const [data, setData] = useState<ExpensesView | Promise<ExpensesView>>(() => view("2026-12", 6289));
    router.push.mockImplementation(() => setData(new Promise<ExpensesView>((done) => (arrive = done))));
    const shown = data instanceof Promise ? use(data) : data;
    return <Screen data={shown} today={TODAY} initialView="calendar" {...extra} />;
  }
  const result = render(<App />);
  return { ...result, arrive: (v: ExpensesView) => act(async () => arrive(v)) };
}
const tap = (name: string) => act(async () => void fireEvent.click(screen.getByRole("link", { name })));
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

describe("moving between budgets", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    router.push.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("names the budget tapped at once and fades the old figures, then shows placeholders, then the new figures", async () => {
    const { container, arrive } = setup(ExpensesOverview);
    await tap("Previous budget");
    expect(router.push).toHaveBeenCalledWith("/expenses?month=2026-11");
    expect(screen.getByRole("button", { name: "24 Nov – 23 Dec" })).toBeInTheDocument();
    expect(screen.getAllByRole("status").some((s) => s.textContent === "Loading")).toBe(true);
    const old = screen.getByText("Shop 2026-12").closest("[inert]");
    expect(old).toHaveClass("opacity-45");
    expect(container.querySelector("[data-skeleton-grid]")).toBeNull();

    await wait(300);
    expect(container.querySelector("[data-skeleton-grid]")).not.toBeNull();
    expect(old).not.toBeVisible();

    await arrive(view("2026-11", 379827));
    expect(container.querySelector("[data-skeleton-grid]")).toBeNull();
    expect(screen.getByText("Shop 2026-11")).toBeVisible();
    expect(container.querySelector("[inert]")).toBeNull();
    expect(screen.getByRole("link", { name: "Next budget" })).toHaveAttribute("href", "/expenses?month=2026-12");
  });

  it("a second tap before the first has loaded steps on from the budget named", async () => {
    setup(ExpensesOverview);
    await tap("Previous budget");
    await tap("Previous budget");
    expect(router.push).toHaveBeenLastCalledWith("/expenses?month=2026-10");
    expect(screen.getByRole("button", { name: "24 Oct – 23 Nov" })).toBeInTheDocument();
  });

  it("Analytics keeps its period row and shows the ring's placeholder", async () => {
    const { container } = setup(ExpensesOverview, { initialView: "analytics" });
    await tap("Previous budget");
    await wait(300);
    expect(screen.getByRole("button", { name: "24 Nov – 23 Dec" })).toBeVisible();
    expect(container.querySelector(".size-59.skeleton-sweep")).not.toBeNull();
  });

  it("All expenses does the same", async () => {
    const { container, arrive } = setup(AllExpenses);
    await tap("Previous budget");
    expect(router.push).toHaveBeenCalledWith("/expenses/all?month=2026-11");
    expect(screen.getByRole("button", { name: "24 Nov – 23 Dec" })).toBeInTheDocument();
    await wait(300);
    expect(container.querySelectorAll("[data-skeleton-row]")).toHaveLength(3);
    await arrive(view("2026-11", 379827));
    expect(screen.getByText("Shop 2026-11")).toBeVisible();
  });
});
