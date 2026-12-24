import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FundView, SavingView } from "@/lib/data/funds";

// Task 12: the Saving tab rebuilt on ds (F1, F2, F7, T1f), with its toasts (R131, R132).

const actions = vi.hoisted(() => ({
  addToFundAction: vi.fn(),
  withdrawFromFundAction: vi.fn(),
  moveBetweenFundsAction: vi.fn(),
  undoAddToFundAction: vi.fn(),
  undoFundChangeAction: vi.fn(),
  deleteFundAction: vi.fn(),
  keepFundAction: vi.fn(),
}));
vi.mock("@/app/(app)/budget/fundActions", () => actions);
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { SavingTab, type SavingTrips } from "./SavingTab";
import { keepSavingToast } from "./fundToast";

const today = "2026-12-13";
function fund(over: Partial<FundView>): FundView {
  return {
    id: "x",
    name: "X",
    openingPence: 0,
    balancePence: 0,
    targetPence: null,
    targetDate: null,
    icon: null,
    colour: null,
    kind: "saving",
    tripId: null,
    progressPercent: null,
    history: [],
    ...over,
  };
}
const emergency = fund({ id: "e", name: "Emergency savings", balancePence: 190000, targetPence: 500000, progressPercent: 38, icon: "umbrella", colour: "5" });
const investment = fund({ id: "i", name: "Investment", balancePence: 10000, icon: "chart", colour: "2" });
const japanPot = fund({ id: "jp", name: "Japan", balancePence: 80000, kind: "trip", tripId: "japan" });
const taiwanPot = fund({ id: "tw", name: "Taiwan", balancePence: 161760, kind: "trip", tripId: "taiwan" });
const view: SavingView = {
  funds: [emergency, investment, japanPot, taiwanPot],
  waiting: [{ periodId: "p1", start: "2026-11-24", end: "2026-12-23", savingsPence: 40000, prefill: [], prefillFrom: "none" }],
  thisBudgetPence: 40000,
  perBudget: {},
};
const trips: SavingTrips = {
  now: { id: "taiwan", name: "Taiwan", flag: "🇹🇼", fundId: "tw", leftPence: 161760, spentPence: 31240, perDayPence: 4757, dayIndex: 10, days: 43 },
  coming: [{ id: "japan", name: "Japan", flag: "🇯🇵", fundId: "jp", savedPence: 80000, budgetPence: 200000, startDate: "2027-04-04" }],
};
const props = { view, today, leftToSpendPence: 235698, trips, tripPromptFund: null };

beforeEach(() => {
  window.sessionStorage.clear();
  for (const f of [...Object.values(actions), ...Object.values(router)]) f.mockReset();
});

describe("F1 · the summary card", () => {
  it("adds up funds and trips not being spent, says this budget's savings and the trip being spent", () => {
    render(<SavingTab {...props} />);
    const card = screen.getByRole("region", { name: "Saved in funds and trips" });
    expect(card).toHaveTextContent("£2,800.00");
    expect(card).toHaveTextContent("+£400.00 this budget · £1,617.60 more is being spent on your Taiwan trip");
  });

  it("ends with the savings waiting to be moved, whose Move opens F6", () => {
    render(<SavingTab {...props} />);
    const card = screen.getByRole("region", { name: "Saved in funds and trips" });
    expect(card).toHaveTextContent("£400.00 waiting to be moved");
    expect(screen.getByText("£400.00 waiting to be moved")).not.toHaveClass("truncate");
    expect(card).toHaveTextContent("This budget's savings");
    expect(within(card).getByRole("link", { name: "Move" })).toHaveAttribute("href", "/budget/move?period=p1");
  });
});

describe("F1 · Funds and Trips", () => {
  it("lists saving funds with their own icon and colour, a 6 bar and the target line", () => {
    render(<SavingTab {...props} />);
    const list = screen.getByRole("region", { name: "Funds" });
    expect(within(list).getByRole("link", { name: "Add fund" })).toHaveAttribute("href", "/budget/funds/new");
    const row = within(list).getByRole("link", { name: /Emergency savings/ });
    expect(row).toHaveAttribute("href", "/budget/funds/e");
    expect(row).toHaveTextContent("£1,900.00");
    expect(row).toHaveTextContent("38% of £5,000");
    expect(row).toHaveTextContent("No date");
    expect(row.querySelector("[data-progress]")).toHaveClass("h-bar-row");
    expect(within(list).getByRole("link", { name: /Investment/ })).toHaveTextContent("No target");
    expect(within(list).queryByRole("link", { name: /Japan/ })).toBeNull();
  });

  it("puts trips in their own card: spending now and saving, each opening the trip, with All trips", () => {
    render(<SavingTab {...props} />);
    const card = screen.getByRole("region", { name: "Trips" });
    expect(within(card).getByRole("link", { name: "All trips" })).toHaveAttribute("href", "/expenses/trips");
    const taiwan = within(card).getByRole("link", { name: /Taiwan/ });
    expect(taiwan).toHaveAttribute("href", "/expenses/trips/taiwan");
    expect(taiwan).toHaveTextContent("£1,617.60 left");
    expect(taiwan).toHaveTextContent("Spending now · day 10 of 43");
    expect(taiwan).toHaveTextContent("£47 a day");
    const japan = within(card).getByRole("link", { name: /Japan/ });
    expect(japan).toHaveTextContent("£800.00");
    expect(japan).toHaveTextContent("Saving · £800 of £2,000");
    expect(japan).toHaveTextContent("in 112 days");
  });

  it("has no Trips card without a trip now or coming", () => {
    render(<SavingTab {...props} trips={{ now: null, coming: [] }} />);
    expect(screen.queryByRole("region", { name: "Trips" })).toBeNull();
  });
});

describe("F2 · a fund's ⋯ menu", () => {
  it("offers Add money, Withdraw, Move to another fund, Edit and, last and red, Delete fund", () => {
    render(<SavingTab {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Emergency savings" }));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Add money", "Withdraw", "Move to another fund", "Edit", "Delete fund"]);
    expect(items.at(-1)).toHaveClass("text-danger-fg");
    // No name at the top of a ⋯ menu (F2; David, 24 Dec, for every menu).
    expect(screen.getByRole("menu").querySelector("p")).toBeNull();
  });

  it("Withdraw opens FA2 and its toast has Undo", async () => {
    actions.withdrawFromFundAction.mockResolvedValue({ undoId: "u1" });
    actions.undoFundChangeAction.mockResolvedValue({});
    render(<SavingTab {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Emergency savings" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Withdraw" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Amount" }), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Withdraw £100.00" }));
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("£100.00 from Emergency savings added to this month's spending money");
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(actions.undoFundChangeAction).toHaveBeenCalledWith("u1"));
  });

  it("a fund that still holds money can't be deleted: the sheet says so", () => {
    render(<SavingTab {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Emergency savings" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete fund" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Emergency savings?" });
    expect(dialog).toHaveTextContent("Emergency savings still holds £1,900.00. Withdraw it or move it to another fund first.");
    expect(within(dialog).queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("an empty fund is deleted after asking", async () => {
    actions.deleteFundAction.mockResolvedValue({});
    const empty = fund({ id: "old", name: "Old fund" });
    render(<SavingTab {...props} view={{ ...view, funds: [...view.funds, empty] }} />);
    fireEvent.click(screen.getByRole("button", { name: "More for Old fund" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete fund" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Old fund?" });
    expect(within(dialog).getByRole("button", { name: "Keep it" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete fund" }));
    await waitFor(() => expect(actions.deleteFundAction).toHaveBeenCalledWith("old"));
  });
});

describe("F6's toast lands here (R131)", () => {
  it("shows Move to funds' toast once, with Undo", async () => {
    actions.undoFundChangeAction.mockResolvedValue({});
    keepSavingToast({ kind: "split", undoId: "s1", amountPence: 40000, names: ["Emergency savings", "Investment"] });
    render(<SavingTab {...props} />);
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("£400.00 moved into your funds");
    expect(toast).toHaveTextContent("Emergency savings, Investment");
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(actions.undoFundChangeAction).toHaveBeenCalledWith("s1"));
    expect(window.sessionStorage.length).toBe(0);
  });

  it("a failed Undo is said on the screen", async () => {
    actions.undoFundChangeAction.mockResolvedValue({ error: "That money has moved since, so this can't be undone." });
    keepSavingToast({ kind: "split", undoId: "s1", amountPence: 40000, names: ["Emergency savings"] });
    render(<SavingTab {...props} />);
    fireEvent.click(within(await screen.findByRole("status")).getByRole("button", { name: "Undo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That money has moved since, so this can't be undone.");
  });
});

describe("F7 · no funds yet", () => {
  it("says this budget's savings and asks for a fund, in the Funds card's empty state", () => {
    render(<SavingTab {...props} view={{ ...view, funds: [] }} trips={{ now: null, coming: [] }} />);
    const card = screen.getByRole("region", { name: "Saving this budget" });
    expect(card).toHaveTextContent("£400.00");
    expect(card).toHaveTextContent("Add a fund to decide where it goes");
    expect(card).not.toHaveTextContent("waiting to be moved");
    const funds = screen.getByRole("region", { name: "Funds" });
    expect(funds).toHaveTextContent("No funds yet");
    expect(funds).toHaveTextContent("A fund is money set aside for one thing, like a trip or emergencies.");
    expect(within(funds).getAllByRole("link", { name: "Add fund" }).at(-1)).toHaveAttribute("href", "/budget/funds/new");
  });
});

describe("T1f · Is Taiwan a trip? (rendered with the page, so nothing moves)", () => {
  it("shows for the fund the server picked, and Keep as a fund hides it and remembers", async () => {
    actions.keepFundAction.mockResolvedValue({});
    const taiwan = fund({ id: "t", name: "Taiwan", balancePence: 5000 });
    render(<SavingTab {...props} view={{ ...view, funds: [...view.funds, taiwan] }} tripPromptFund={{ id: "t", name: "Taiwan" }} />);
    const card = screen.getByRole("region", { name: /Is Taiwan a trip\?/ });
    fireEvent.click(within(card).getByRole("button", { name: "Keep as a fund" }));
    expect(screen.queryByRole("region", { name: /Is Taiwan a trip\?/ })).toBeNull();
    await waitFor(() => expect(actions.keepFundAction).toHaveBeenCalledWith("t"));
  });

  it("Make it a trip opens the conversion", () => {
    render(<SavingTab {...props} tripPromptFund={{ id: "t", name: "Taiwan" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Make it a trip" }));
    expect(router.push).toHaveBeenCalledWith("/budget/funds/t/trip");
  });
});
