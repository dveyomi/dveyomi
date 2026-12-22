import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FundView, SavingView, WaitingPrompt } from "@/lib/data/funds";

const actions = vi.hoisted(() => ({
  confirmSavingsAction: vi.fn(),
  saveFundAction: vi.fn(),
  addToFundAction: vi.fn(),
  withdrawFromFundAction: vi.fn(),
  moveBetweenFundsAction: vi.fn(),
}));
vi.mock("@/app/(app)/budget/fundActions", () => actions);
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { SavingTab } from "./SavingTab";

const TODAY = "2026-11-21";

function fund(over: Partial<FundView> = {}): FundView {
  return {
    id: "holiday",
    name: "Holiday",
    openingPence: 10000,
    balancePence: 23000,
    targetPence: 100000,
    targetDate: "2027-07-31",
    progressPercent: 23,
    icon: null,
    colour: null,
    kind: "saving",
    history: [],
    ...over,
  };
}

const holiday = fund({
  history: [
    { date: "2026-11-12", direction: "out", amountPence: 12000, label: "expense", refId: "t1", title: "Flights", note: null, source: "expense" },
    { date: "2026-11-02", direction: "out", amountPence: 5000, label: "withdrawal", refId: "m2", title: "Withdrawn", note: null, source: "withdrawn" },
    { date: "2026-10-05", direction: "in", amountPence: 30000, label: "contribution", refId: "m1", title: "Added", note: "Birthday money", source: "added" },
  ],
});
const emergency = fund({
  id: "emergency",
  name: "Emergency",
  openingPence: 50000,
  balancePence: 50000,
  targetPence: null,
  targetDate: null,
  progressPercent: null,
});

const prompt: WaitingPrompt = {
  periodId: "nov",
  start: "2026-11-01",
  end: "2026-11-30",
  savingsPence: 30000,
  prefill: [
    { fundId: "holiday", amountPence: 20000 },
    { fundId: "emergency", amountPence: 5000 },
  ],
  prefillFrom: "last_period",
};

function renderTab(view: Partial<SavingView> = {}) {
  return render(<SavingTab view={{ funds: [emergency, holiday], waiting: [prompt], ...view }} today={TODAY} />);
}

beforeEach(() => {
  for (const f of Object.values(actions)) f.mockReset().mockResolvedValue({});
  router.refresh.mockReset();
});

function openMove() {
  fireEvent.click(screen.getByRole("button", { name: "Move your savings" }));
  return screen.getByRole("dialog", { name: "Move your savings" });
}

describe("SavingTab: waiting savings", () => {
  it('shows a waiting prompt as "£300.00 waiting to be moved"', () => {
    renderTab();
    expect(screen.getByText("waiting to be moved", { exact: false }).textContent).toBe("£300.00 waiting to be moved");
    expect(screen.getByText(/1 Nov – 30 Nov/)).toBeInTheDocument();
  });

  it("lists every waiting period, oldest first, each with its own action", () => {
    renderTab({ waiting: [{ ...prompt, periodId: "oct", start: "2026-10-01", end: "2026-10-31", savingsPence: 10000 }, prompt] });
    const texts = screen.getAllByText("waiting to be moved", { exact: false }).map((n) => n.textContent);
    expect(texts).toEqual(["£100.00 waiting to be moved", "£300.00 waiting to be moved"]);
    expect(screen.getAllByRole("button", { name: "Move your savings" })).toHaveLength(2);
  });

  it("shows nothing waiting when every period's savings were moved", () => {
    renderTab({ waiting: [] });
    expect(screen.queryByText(/waiting to be moved/)).not.toBeInTheDocument();
  });
});

describe("MoveSavingsSheet", () => {
  it("pre-fills last period's split and shows what is left to place, with Confirm disabled", () => {
    renderTab();
    const sheet = openMove();
    expect(within(sheet).getByLabelText("Holiday")).toHaveValue("200.00");
    expect(within(sheet).getByLabelText("Emergency")).toHaveValue("50.00");
    expect(within(sheet).getByText("Pre-filled with last period's split.")).toBeInTheDocument();
    expect(within(sheet).getByRole("status")).toHaveTextContent("£50.00 left to place");
    expect(within(sheet).getByRole("button", { name: "Confirm" })).toBeDisabled();
    expect(within(sheet).getByRole("button", { name: "Confirm" })).toHaveAccessibleDescription("£50.00 left to place");
  });

  it("shows how much over when the amounts are more than the savings", () => {
    renderTab();
    const sheet = openMove();
    fireEvent.change(within(sheet).getByLabelText("Emergency"), { target: { value: "150" } });
    expect(within(sheet).getByRole("status")).toHaveTextContent("£50.00 over");
    expect(within(sheet).getByRole("button", { name: "Confirm" })).toBeDisabled();
  });

  it("confirms an edited split that adds up, then closes and refreshes", async () => {
    renderTab();
    const sheet = openMove();
    fireEvent.change(within(sheet).getByLabelText("Emergency"), { target: { value: "100" } });
    expect(within(sheet).getByRole("status")).toHaveTextContent("All £300.00 placed");
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Confirm" })));
    expect(actions.confirmSavingsAction).toHaveBeenCalledWith("nov", [
      { fundId: "emergency", amountPence: 10000 },
      { fundId: "holiday", amountPence: 20000 },
    ]);
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Savings moved into your funds")).toHaveFocus();
  });

  it("sends part of the savings to a new fund created in the same confirm", async () => {
    renderTab();
    const sheet = openMove();
    fireEvent.click(within(sheet).getByRole("button", { name: "Send to a new fund" }));
    fireEvent.change(within(sheet).getByLabelText("New fund name"), { target: { value: "New car" } });
    fireEvent.change(within(sheet).getByLabelText("Target (optional)"), { target: { value: "5000" } });
    fireEvent.change(within(sheet).getByLabelText("Amount for the new fund"), { target: { value: "50" } });
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Confirm" })));
    expect(actions.confirmSavingsAction).toHaveBeenCalledWith("nov", [
      { fundId: "emergency", amountPence: 5000 },
      { fundId: "holiday", amountPence: 20000 },
      { newFund: { name: "New car", targetPence: 500000 }, amountPence: 5000 },
    ]);
  });

  it("keeps Confirm disabled while a new fund has no name", () => {
    renderTab();
    const sheet = openMove();
    fireEvent.click(within(sheet).getByRole("button", { name: "Send to a new fund" }));
    fireEvent.change(within(sheet).getByLabelText("Amount for the new fund"), { target: { value: "50" } });
    expect(within(sheet).getByRole("button", { name: "Confirm" })).toBeDisabled();
    fireEvent.click(within(sheet).getByRole("button", { name: "Remove the new fund" }));
    expect(within(sheet).queryByLabelText("New fund name")).not.toBeInTheDocument();
  });

  it("shows the server's refusal and stays open", async () => {
    actions.confirmSavingsAction.mockResolvedValue({ error: "These savings have already been moved." });
    renderTab();
    const sheet = openMove();
    fireEvent.change(within(sheet).getByLabelText("Emergency"), { target: { value: "100" } });
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Confirm" })));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("These savings have already been moved.");
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("starts empty with a new-fund line when there are no funds yet", () => {
    renderTab({ funds: [], waiting: [{ ...prompt, prefill: [], prefillFrom: "none" }] });
    const sheet = openMove();
    expect(within(sheet).getByLabelText("New fund name")).toBeInTheDocument();
    expect(within(sheet).getByRole("status")).toHaveTextContent("£300.00 left to place");
  });
});

describe("SavingTab: funds", () => {
  const row = (name: string) => screen.getByRole("listitem", { name });
  const menu = (name: string) => fireEvent.click(screen.getByRole("button", { name: `More for ${name}` }));

  it("sums your funds at the top, with this budget's savings waiting to move", () => {
    renderTab();
    const top = screen.getByRole("region", { name: "Saved in your funds" });
    expect(top).toHaveTextContent("£730.00");
    expect(top).toHaveTextContent("£300.00 waiting to be moved");
  });

  it("puts a trip's money under Trips, opening the trip", () => {
    const japan = fund({ id: "japan-fund", name: "Japan", kind: "trip", tripId: "japan-trip", balancePence: 80000, targetPence: 200000, progressPercent: 40 });
    renderTab({ funds: [emergency, holiday, japan] });
    expect(within(screen.getByRole("list", { name: "Saving towards" })).getAllByRole("listitem").map((li) => li.getAttribute("aria-label"))).toEqual([
      "Emergency",
      "Holiday",
    ]);
    const trips = screen.getByRole("list", { name: "Trips" });
    expect(within(trips).getByRole("link", { name: /Japan/ })).toHaveAttribute("href", "/expenses/trips/japan-trip");
  });

  it("lists funds under Saving towards, each with its icon, amount, bar and target line, linking to the fund", () => {
    renderTab();
    expect(screen.getByRole("link", { name: "Add fund" })).toHaveAttribute("href", "/budget/funds/new");
    const group = screen.getByRole("list", { name: "Saving towards" });
    expect(within(group).getAllByRole("listitem").map((li) => li.getAttribute("aria-label"))).toEqual(["Emergency", "Holiday"]);
    const holiday = row("Holiday");
    expect(holiday).toHaveTextContent("£230.00");
    expect(holiday).toHaveTextContent("23% of £1,000");
    expect(holiday).toHaveTextContent("by July 2027");
    expect(within(holiday).getByRole("progressbar", { name: "Holiday progress" })).toHaveAttribute("aria-valuenow", "23");
    expect(within(holiday).getByRole("link", { name: /Holiday/ })).toHaveAttribute("href", "/budget/funds/holiday");
  });

  it("says No target, with an empty bar, for a fund without one", () => {
    renderTab();
    expect(row("Emergency")).toHaveTextContent("No target");
    expect(within(row("Emergency")).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("shows a balance below zero in the danger colour, never clamped", () => {
    renderTab({ funds: [fund({ balancePence: -4000, progressPercent: 0 })] });
    expect(within(row("Holiday")).getByText("-£40.00")).toHaveClass("text-danger-fg");
  });

  it("offers to create the first fund when there are none", () => {
    renderTab({ funds: [], waiting: [] });
    expect(screen.getByText("No funds yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add fund" })).toHaveAttribute("href", "/budget/funds/new");
  });

  it("the ⋯ menu offers Add money, Withdraw, Move to another fund, Turn into a trip and Edit", () => {
    renderTab();
    menu("Holiday");
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Add money", "Withdraw", "Move to another fund", "Turn into a trip", "Edit"]);
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveAttribute("href", "/budget/funds/holiday/edit");
    expect(screen.getByRole("menuitem", { name: "Turn into a trip" })).toHaveAttribute("href", "/budget/funds/holiday/trip");
  });

  it("leaves out Withdraw and Move on an empty fund, and Move with no other fund", () => {
    renderTab({ funds: [fund({ balancePence: 0, progressPercent: 0 })] });
    menu("Holiday");
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Add money", "Turn into a trip", "Edit"]);
  });

  it("adds money to a fund, dated today unless changed", async () => {
    renderTab();
    menu("Holiday");
    fireEvent.click(screen.getByRole("menuitem", { name: "Add money" }));
    const sheet = screen.getByRole("dialog", { name: "Add money to Holiday" });
    expect(within(sheet).getByLabelText("Date")).toHaveValue(TODAY);
    expect(within(sheet).getByRole("radio", { name: "From this month's spending money" })).toBeChecked();
    fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: "25" } });
    fireEvent.change(within(sheet).getByLabelText("Note (optional)"), { target: { value: "Gift" } });
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Add money" })));
    expect(actions.addToFundAction).toHaveBeenCalledWith("holiday", { amountPence: 2500, date: TODAY, note: "Gift", source: "spending" });
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("£25.00 moved from this month's spending money to Holiday")).toBeInTheDocument();
  });

  it("adds money you already had without touching the budget", async () => {
    renderTab();
    menu("Holiday");
    fireEvent.click(screen.getByRole("menuitem", { name: "Add money" }));
    const sheet = screen.getByRole("dialog", { name: "Add money to Holiday" });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Money I already had" }));
    fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: "25" } });
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Add money" })));
    expect(actions.addToFundAction).toHaveBeenCalledWith("holiday", { amountPence: 2500, date: TODAY, note: "", source: "elsewhere" });
    expect(screen.getByText("Added to Holiday")).toBeInTheDocument();
  });

  it("withdraws into this month's spending money by default", async () => {
    renderTab();
    menu("Holiday");
    fireEvent.click(screen.getByRole("menuitem", { name: "Withdraw" }));
    const sheet = screen.getByRole("dialog", { name: "Withdraw from Holiday" });
    expect(within(sheet).getByRole("radio", { name: "Add to this month's spending money" })).toBeChecked();
    fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: "100" } });
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Withdraw" })));
    expect(actions.withdrawFromFundAction).toHaveBeenCalledWith("holiday", { amountPence: 10000, date: TODAY, note: "", destination: "spending" });
    expect(screen.getByText("£100.00 from Holiday added to this month's spending money")).toBeInTheDocument();
  });

  it("shows a refused withdrawal on its field", async () => {
    actions.withdrawFromFundAction.mockResolvedValue({ error: "You can't withdraw more than the fund holds (£230.00).", field: "amount" });
    renderTab();
    menu("Holiday");
    fireEvent.click(screen.getByRole("menuitem", { name: "Withdraw" }));
    const sheet = screen.getByRole("dialog", { name: "Withdraw from Holiday" });
    fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: "500" } });
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Withdraw" })));
    expect(within(sheet).getByText("You can't withdraw more than the fund holds (£230.00).")).toBeInTheDocument();
  });

  it("moves money to another fund", async () => {
    renderTab();
    menu("Holiday");
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to another fund" }));
    const sheet = screen.getByRole("dialog", { name: "Move money from Holiday" });
    expect(within(sheet).getByLabelText("To")).toHaveValue("emergency");
    fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: "50" } });
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Move money" })));
    expect(actions.moveBetweenFundsAction).toHaveBeenCalledWith("holiday", "emergency", { amountPence: 5000, date: TODAY, note: "" });
    expect(screen.getByText("£50.00 moved from Holiday to Emergency")).toBeInTheDocument();
  });
});
