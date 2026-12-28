import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ path: "/", query: "", back: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/trail", () => ({ stepsBackTo: () => 1, pathBefore: () => undefined, jumpBack: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: nav.push, back: nav.back }),
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(nav.query),
}));

import { keepOpened, openedRow } from "@/lib/openedRow";
import { forgetFormFacts, keepFormFacts, type FormFacts } from "@/lib/formFacts";
import { ExpenseRow, ListRow } from "./ds";
import { ExpenseLoading, NewExpenseLoading } from "./ExpenseLoading";
import { NewPaymentLoading, PaymentLoading, RecurringLoading } from "./RecurringLoading";

const sweeps = (c: HTMLElement) => [...c.querySelectorAll(".skeleton-sweep")];
const hidden = (c: HTMLElement) => sweeps(c).filter((s) => s.classList.contains("invisible"));

describe("screens while they load (R111)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    nav.query = "";
  });
  afterEach(() => {
    vi.useRealTimers();
    forgetFormFacts();
  });

  const facts: FormFacts = {
    today: "2026-12-28",
    categories: [
      { id: "g", name: "Grocery", kind: "need" },
      { id: "d", name: "Debts", kind: "need" },
    ],
    funds: [{ id: "f", name: "Rainy day", balancePence: 5000 }],
    trips: [{ id: "t", name: "Taiwan", startDate: "2026-12-04", endDate: "2027-01-15", fundId: null, flag: null }],
    cashSources: {},
    debts: [{ id: "c", name: "Clearpay", leftPence: 20000 }],
    usage: { g: 3 },
  };

  it.each([
    ["Add expense", "/expenses/new", NewExpenseLoading],
    ["New recurring payment", "/expenses/recurring/new", NewPaymentLoading],
  ])("Close on %s goes back to your place before it has loaded too (R151)", (_, path, Loading) => {
    nav.path = path;
    nav.back.mockReset();
    render(<Loading />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(nav.back).toHaveBeenCalledOnce();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("Add expense on a trip has the form's own Card or Cash, categories and Trip row, greyed out", () => {
    keepFormFacts(facts);
    nav.path = "/expenses/new";
    const { container } = render(<NewExpenseLoading />);
    for (const words of ["Card", "Cash", "Grocery", "Debts", "Trip", "Taiwan", "Spending money"]) expect(screen.getByText(words)).toBeInTheDocument();
    expect(sweeps(container)).toHaveLength(0);
    expect(screen.getByText("Save").closest("button")).toBeDisabled();
  });

  it("an expense has its Trip and debt rows, with shapes only for what its row can't know", () => {
    keepFormFacts(facts);
    nav.path = "/expenses/3";
    keepOpened("/expenses/3", { name: "Card payment", pence: 2500, cash: null, expense: { date: "2026-12-28", categoryId: "d", paidWith: "card", automatic: false, fundName: null, debtId: null } });
    const { container } = render(<ExpenseLoading />);
    for (const words of ["Cash", "Which debt?", "Clearpay", "Trip", "Spending money", "Repeat"]) expect(screen.getByText(words)).toBeInTheDocument();
    expect(screen.queryByText("Never")).toBeNull();
    expect(sweeps(container)).toHaveLength(2);
  });

  it("an automatic payment says so, and has no Card or Cash, as the form", () => {
    keepFormFacts(facts);
    nav.path = "/expenses/4";
    keepOpened("/expenses/4", { name: "Netflix", pence: 1099, cash: null, expense: { date: "2026-12-28", categoryId: "g", paidWith: "card", automatic: true, fundName: null, debtId: null } });
    render(<ExpenseLoading />);
    expect(screen.getByText("Added automatically on its due day")).toBeInTheDocument();
    expect(screen.queryByText("Cash")).toBeNull();
  });

  it("an expense shows what its row knew at once: name, amount, category and date", () => {
    nav.path = "/expenses/1";
    keepOpened("/expenses/1", { name: "Tesco", pence: 1250, category: { name: "Grocery", icon: "cart" }, dateLabel: "Yesterday, 12 Dec" });
    const { container } = render(<ExpenseLoading />);
    expect(screen.getByRole("heading", { name: "Expense" })).toBeInTheDocument();
    expect(container.querySelector<HTMLInputElement>('[inputmode="decimal"]')).toHaveValue("£12.50");
    expect(screen.getByDisplayValue("Tesco")).toBeInTheDocument();
    expect(screen.getByText("Grocery")).toBeInTheDocument();
    expect(screen.getByText("Yesterday, 12 Dec")).toBeInTheDocument();
    expect(screen.getByText("Repeat")).toBeInTheDocument();
  });

  it("cash shows its own currency, and no Repeat, as the form", () => {
    nav.path = "/expenses/1";
    keepOpened("/expenses/1", { name: "Noodles", pence: 196, cash: { currency: "TWD", amount: 8000 } });
    const { container } = render(<ExpenseLoading />);
    expect(container.querySelector<HTMLInputElement>('[inputmode="decimal"]')).toHaveValue("NT$80");
    expect(screen.queryByText("Repeat")).toBeNull();
  });

  it("opened from a link it is all shapes, which wait 300 ms, and nothing can be tapped but Back", () => {
    nav.path = "/expenses/2";
    nav.query = "returnTo=%2Fbudget%2Fabc";
    const { container } = render(<ExpenseLoading />);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/budget/abc");
    expect(sweeps(container).length).toBeGreaterThan(4);
    expect(hidden(container)).toHaveLength(sweeps(container).length);
    act(() => vi.advanceTimersByTime(300));
    expect(hidden(container)).toHaveLength(0);
    expect(screen.getAllByText("Loading")).toHaveLength(1);
    const busy = container.querySelector("[aria-busy='true']")!;
    expect(busy).toHaveAttribute("inert");
    expect(screen.getByText("Save").closest("button")).toBeDisabled();
  });

  it("Add expense opens with its tabs, £0 and labels; Saving with its own", () => {
    nav.path = "/expenses/new";
    const { unmount } = render(<NewExpenseLoading />);
    expect(screen.getByText("Expense")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("£0")).toBeInTheDocument();
    expect(screen.getByText("Category")).toBeInTheDocument();
    unmount();
    nav.query = "entry=saving";
    render(<NewExpenseLoading />);
    expect(screen.getByText("Into which fund?")).toBeInTheDocument();
    expect(screen.queryByText("Category")).toBeNull();
  });

  it("the recurring list has its title, + and tabs, then rows as shapes", () => {
    const { container } = render(<RecurringLoading />);
    expect(screen.getByRole("heading", { name: "Recurring payments" })).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(300));
    expect(container.querySelectorAll("[data-skeleton-row]").length).toBeGreaterThan(3);
  });

  it("a payment shows its name, amount, how often and next date at once", () => {
    nav.path = "/expenses/recurring/9";
    keepOpened("/expenses/recurring/9", { name: "Netflix", pence: 1099, frequency: "monthly", dateLabel: "Fri 1 Jan" });
    const { container } = render(<PaymentLoading />);
    expect(container.querySelector<HTMLInputElement>('[inputmode="decimal"]')).toHaveValue("£10.99");
    expect(screen.getByDisplayValue("Netflix")).toBeInTheDocument();
    expect(screen.getByText("Monthly")).toBeInTheDocument();
    expect(screen.getByText("Fri 1 Jan")).toBeInTheDocument();
  });

  it("a new payment has its title, £0.00 and labels", () => {
    render(<NewPaymentLoading />);
    expect(screen.getByRole("heading", { name: "New recurring payment" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("£0.00")).toBeInTheDocument();
    expect(screen.getByText("How often")).toBeInTheDocument();
  });

  it("rows hand over what they show when tapped", () => {
    const keep = () => keepOpened("/expenses/7", { name: "Bus" });
    const { unmount } = render(<ExpenseRow expense={{ name: "Bus", categoryName: "Transport", amountPence: 175 }} icon="tag" colour="other" paidWith="Card" href="/expenses/7" onOpen={keep} />);
    fireEvent.click(screen.getByRole("link"));
    expect(openedRow("/expenses/7")).toEqual({ name: "Bus" });
    unmount();
    const tapped = vi.fn();
    render(<ListRow icon={null} title="Rent" href="/x" onClick={tapped} />);
    fireEvent.click(screen.getByRole("link"));
    expect(tapped).toHaveBeenCalledOnce();
  });
});
