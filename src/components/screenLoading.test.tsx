import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ path: "/", query: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(nav.query),
}));

import { keepOpened, openedRow } from "@/lib/openedRow";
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
  afterEach(() => vi.useRealTimers());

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
