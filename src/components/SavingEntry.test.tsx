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

  const where = () => screen.queryByRole("radiogroup", { name: "Where is it from?" });

  it("sets money aside into the first fund by default, from this month's spending money, then goes back", async () => {
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" leftToSpendPence={235698} />);
    expect(fund("Taiwan")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(fund("Emergency savings"));
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "50" } });
    fireEvent.change(screen.getByLabelText("Note (optional)"), { target: { value: "Bonus" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside £50.00" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f2", { amountPence: 5000, date: "2026-12-12", note: "Bonus", source: "spending" });
    expect(push).toHaveBeenCalledWith("/expenses");
  });

  it("C10, C10b: with no amount yet, the tip says what it does and that the next step is where it's from", () => {
    render(<SavingEntry funds={withTrips} trips={[JAPAN]} today="2026-12-12" returnTo="/expenses" leftToSpendPence={235698} />);
    expect(screen.getByText("Moves money into your Taiwan fund. Next, choose where it’s from.")).toBeInTheDocument();
    expect(where()).toBeNull();
    fireEvent.click(within(screen.getByRole("group", { name: "Or towards a trip" })).getByRole("button", { name: "Japan" }));
    expect(screen.getByText("Puts money aside for your Japan trip. Next, choose where it’s from.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Money from/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Repeat" })).toBeNull();
  });

  it("C10s: with an amount, Where is it from? shows Left to spend going down; Money I already had leaves it", async () => {
    render(<SavingEntry funds={[funds[1]]} today="2026-12-12" returnTo="/expenses" leftToSpendPence={235698} />);
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "50" } });
    expect(screen.getByText("into Emergency savings")).toBeInTheDocument();
    expect(screen.queryByText(/Next, choose where it’s from/)).toBeNull();
    const group = where()!;
    const spending = within(group).getByRole("radio", { name: /From this month’s spending money/ });
    expect(spending).toHaveAttribute("aria-checked", "true");
    expect(spending).toHaveTextContent("Left to spend goes down: £2,356.98 → £2,306.98");
    const had = within(group).getByRole("radio", { name: /Money I already had/ });
    expect(had).toHaveTextContent("A gift, a bonus, savings in the bank. Your budget stays as it is");
    fireEvent.click(had);
    expect(had).toHaveAttribute("aria-checked", "true");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside £50.00" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f2", { amountPence: 5000, date: "2026-12-12", note: "", source: "elsewhere" });
  });

  it("C10s: past Left to spend, it says so and picks Money I already had", async () => {
    render(<SavingEntry funds={[funds[1]]} today="2026-12-12" returnTo="/expenses" leftToSpendPence={4000} />);
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "50" } });
    const group = where()!;
    const spending = within(group).getByRole("radio", { name: /From this month’s spending money/ });
    expect(spending).toBeDisabled();
    expect(spending).toHaveTextContent("That’s more than the £40.00 left to spend");
    expect(within(group).getByRole("radio", { name: /Money I already had/ })).toHaveAttribute("aria-checked", "true");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside £50.00" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f2", expect.objectContaining({ source: "elsewhere" }));
  });

  it("C10s: back within Left to spend, the default comes back unless you picked", () => {
    render(<SavingEntry funds={[funds[1]]} today="2026-12-12" returnTo="/expenses" leftToSpendPence={4000} />);
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "50" } });
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "30" } });
    expect(within(where()!).getByRole("radio", { name: /From this month’s spending money/ })).toHaveAttribute("aria-checked", "true");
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
      fireEvent.click(screen.getByRole("button", { name: "Set aside £5.00" }));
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

describe("Set aside from a trip (C10b, H2-3)", () => {
  const JAPAN = { id: "t2", name: "Japan", flag: "🇯🇵", startDate: "2027-03-01", endDate: "2027-03-14", fundId: "f3" };
  it("opens on Saving with the trip picked under Or towards a trip", () => {
    render(
      <AddEntryTabs
        initial="saving"
        returnTo="/expenses/trips/t2"
        expense={<p>expense form</p>}
        saving={<SavingEntry funds={[...funds, { id: "f3", name: "Japan trip" }]} trips={[JAPAN]} initialFundId="f3" today="2026-12-12" returnTo="/expenses/trips/t2" />}
      />,
    );
    expect(screen.getByRole("tabpanel", { name: "Saving" })).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Or towards a trip" })).getByRole("button", { name: "Japan" })).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("group", { name: "Into which fund?" })).getByRole("button", { name: "Taiwan" })).toHaveAttribute("aria-pressed", "false");
  });
});
