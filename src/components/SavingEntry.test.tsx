import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ addToFundAction: vi.fn() }));
vi.mock("@/app/(app)/budget/fundActions", () => actions);
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

import { AddEntryTabs } from "./AddEntryTabs";
import { SavingEntry } from "./SavingEntry";

const funds = [
  { id: "f1", name: "Taiwan" },
  { id: "f2", name: "Emergency savings" },
];

beforeEach(() => {
  actions.addToFundAction.mockReset().mockResolvedValue({});
  push.mockReset();
});

describe("SavingEntry (C10)", () => {
  const JAPAN = { id: "t2", name: "Japan", flag: "🇯🇵", startDate: "2027-03-01", endDate: "2027-03-14", fundId: "f3" };
  const TAIWAN = { id: "t1", name: "Taiwan", flag: "🇹🇼", startDate: "2026-12-01", endDate: "2027-01-12", fundId: "f1" };
  const withTrips = [...funds, { id: "f3", name: "Japan trip" }];
  const fund = (name: string) => within(screen.getByRole("group", { name: "Into which fund?" })).getByRole("button", { name });

  it("sets money aside into the first fund by default, then goes back", async () => {
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" />);
    expect(fund("Taiwan")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(fund("Emergency savings"));
    expect(screen.getByText("Moves money into your Emergency savings fund. It comes off Left to spend.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "50" } });
    fireEvent.change(screen.getByLabelText("Note (optional)"), { target: { value: "Bonus" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f2", { amountPence: 5000, date: "2026-12-12", note: "Bonus", source: "spending" });
    expect(push).toHaveBeenCalledWith("/expenses");
  });

  it("lists a trip's pot under Or towards a trip, not as a fund, only before the trip starts", async () => {
    render(<SavingEntry funds={withTrips} trips={[JAPAN, TAIWAN]} today="2026-12-12" returnTo="/expenses" />);
    const fundsGroup = screen.getByRole("group", { name: "Into which fund?" });
    expect(within(fundsGroup).queryByRole("button", { name: "Japan trip" })).toBeNull();
    expect(within(fundsGroup).queryByRole("button", { name: "Taiwan" })).toBeNull();
    expect(fund("Emergency savings")).toHaveAttribute("aria-pressed", "true");
    const tripGroup = screen.getByRole("group", { name: "Or towards a trip" });
    expect(within(tripGroup).getAllByRole("button").map((b) => b.textContent)).toEqual(["🇯🇵Japan"]);
    fireEvent.click(within(tripGroup).getByRole("button", { name: "Japan" }));
    expect(fund("Emergency savings")).toHaveAttribute("aria-pressed", "false");
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "20" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f3", expect.objectContaining({ amountPence: 2000 }));
  });

  it("takes the money from this month's spending money by default, and can record money you already had", async () => {
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" />);
    expect(screen.getByText("Moves money into your Taiwan fund. It comes off Left to spend.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Money from Spending money" }));
    const sheet = screen.getByRole("dialog", { name: "Money from" });
    expect(within(sheet).getByRole("radio", { name: /From this month's spending money/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("radio", { name: /Money I already had/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Money from Money I already had" })).toBeInTheDocument();
    expect(screen.getByText("Moves money into your Taiwan fund. Your budget stays as it is.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "20" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f1", { amountPence: 2000, date: "2026-12-12", note: "", source: "elsewhere" });
  });

  it("the Date row opens the date picker, up to today", () => {
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" />);
    fireEvent.click(screen.getByRole("button", { name: "Date Today, 12 Dec" }));
    const sheet = screen.getByRole("dialog", { name: "Date" });
    expect(within(sheet).getByRole("button", { name: "Next month" })).toBeDisabled();
  });

  it("Set aside waits for an amount, and shows the server's error on it", async () => {
    actions.addToFundAction.mockResolvedValue({ error: "Enter an amount", field: "amount" });
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" />);
    expect(screen.getByRole("button", { name: "Set aside" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "5" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(screen.getByLabelText("Amount")).toHaveAttribute("aria-invalid", "true");
  });

  it("New fund opens Add fund (F4); with no funds, says so", () => {
    render(<SavingEntry funds={[]} today="2026-12-12" returnTo="/expenses" />);
    expect(screen.getByRole("link", { name: "New fund" })).toHaveAttribute("href", "/budget/funds/new");
    expect(screen.getByText("You have no savings funds yet.")).toBeInTheDocument();
  });
});

describe("AddEntryTabs", () => {
  it("has Close back to where it came from, starts on Expense and switches to Saving (C2, C10)", () => {
    render(<AddEntryTabs returnTo="/expenses" expense={<p>expense form</p>} saving={<p>saving form</p>} />);
    expect(screen.getByRole("radio", { name: "Expense" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("expense form")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Saving" }));
    expect(screen.getByText("saving form")).toBeInTheDocument();
    expect(screen.queryByText("expense form")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(push).toHaveBeenCalledWith("/expenses");
  });
});
