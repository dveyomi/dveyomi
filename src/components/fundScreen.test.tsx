import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FundView } from "@/lib/data/funds";

// F3: a fund's own screen on ds, with FA1 and FA2 and their toasts.

const actions = vi.hoisted(() => ({
  addToFundAction: vi.fn(),
  withdrawFromFundAction: vi.fn(),
  moveBetweenFundsAction: vi.fn(),
  undoAddToFundAction: vi.fn(),
  undoFundChangeAction: vi.fn(),
  deleteFundAction: vi.fn(),
}));
vi.mock("@/app/(app)/budget/fundActions", () => actions);
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { FundScreen } from "./FundScreen";

const today = "2026-12-13";
const emergency: FundView = {
  id: "e",
  name: "Emergency savings",
  openingPence: 0,
  balancePence: 190000,
  targetPence: 500000,
  targetDate: null,
  icon: null,
  colour: "5",
  kind: "saving",
  tripId: null,
  progressPercent: 38,
  history: [
    { date: "2026-11-24", direction: "in", amountPence: 20000, label: "contribution", refId: "m1", title: "Added", note: null, source: "budget" },
    { date: "2026-10-09", direction: "out", amountPence: 25000, label: "withdrawal", refId: "m2", title: "Withdrawn", note: "Car repair", source: "withdrawn" },
    { date: "2026-10-01", direction: "in", amountPence: 5000, label: "contribution", refId: "m3", title: "Added", note: "From October spending", source: "added" },
  ],
};
const props = { fund: emergency, others: [], today, leftToSpendPence: 235698, perBudgetPence: 20000 };

beforeEach(() => {
  for (const f of [...Object.values(actions), ...Object.values(router)]) f.mockReset();
});

describe("F3", () => {
  it("has Back to funds and the ⋯ menu, then the icon, name and what's saved", () => {
    render(<FundScreen {...props} />);
    expect(screen.getByRole("link", { name: "Back to funds" })).toHaveAttribute("href", "/budget?tab=saving");
    expect(screen.getByRole("button", { name: "More for Emergency savings" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Emergency savings" })).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(screen.getByText("£1,900.00")).toHaveClass("text-hero");
  });

  it("shows progress with an 8 bar and the plan: what's to go at this many a budget", () => {
    render(<FundScreen {...props} />);
    expect(screen.getByText("38% of £5,000")).toBeInTheDocument();
    expect(screen.getByText("No date")).toBeInTheDocument();
    expect(document.querySelector("[data-progress]")).toHaveClass("h-bar");
    expect(screen.getByText("£3,100 to go. At £200 a budget, about 16 budgets.")).toBeInTheDocument();
  });

  it("lists money in and out by where it came from or went", () => {
    render(<FundScreen {...props} />);
    const list = screen.getByRole("list", { name: "Money in and out" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Budget savings");
    expect(rows[0]).toHaveTextContent("+£200.00");
    expect(rows[1]).toHaveTextContent("Taken out · Car repair");
    expect(rows[1]).toHaveTextContent("−£250.00");
    expect(rows[2]).toHaveTextContent("Added · From October spending");
  });

  it("Add money opens FA1, and its toast has Undo", async () => {
    actions.addToFundAction.mockResolvedValue({ id: "a1" });
    actions.undoAddToFundAction.mockResolvedValue({});
    render(<FundScreen {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Add money" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Amount" }), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Add £100.00" }));
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("£100.00 moved from this month's spending money to Emergency savings");
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(actions.undoAddToFundAction).toHaveBeenCalledWith("a1"));
  });

  it("Withdraw is off on an empty fund", () => {
    render(<FundScreen {...props} fund={{ ...emergency, balancePence: 0, history: [] }} />);
    expect(screen.getByRole("button", { name: "Withdraw" })).toBeDisabled();
  });
});
