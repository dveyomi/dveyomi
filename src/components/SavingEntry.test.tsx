import { act, fireEvent, render, screen } from "@testing-library/react";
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

describe("SavingEntry", () => {
  it("sets money aside into the chosen fund, then goes back", async () => {
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" />);
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("radio", { name: "Emergency savings" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f2", { amountPence: 5000, date: "2026-12-12", note: "", source: "spending" });
    expect(push).toHaveBeenCalledWith("/expenses");
  });

  it("takes the money from spending money by default, and can record money you already had", async () => {
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" />);
    fireEvent.click(screen.getByRole("radio", { name: "Taiwan" }));
    expect(screen.getByText("Moves money into your Taiwan fund. It comes off Left to spend.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Money from"), { target: { value: "elsewhere" } });
    expect(screen.getByText("Moves money into your Taiwan fund. Your budget stays as it is.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "20" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(actions.addToFundAction).toHaveBeenCalledWith("f1", { amountPence: 2000, date: "2026-12-12", note: "", source: "elsewhere" });
  });

  it("asks for a fund and an amount, and shows the server's error", async () => {
    actions.addToFundAction.mockResolvedValue({ error: "Enter an amount", field: "amount" });
    render(<SavingEntry funds={funds} today="2026-12-12" returnTo="/expenses" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(screen.getByRole("radiogroup", { name: "Into which fund?" })).toHaveAttribute("aria-invalid", "true");
    expect(actions.addToFundAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: "Taiwan" }));
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "5" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Set aside" }));
    });
    expect(screen.getByLabelText("Amount")).toHaveAttribute("aria-invalid", "true");
  });

  it("with no funds, links to make one", () => {
    render(<SavingEntry funds={[]} today="2026-12-12" returnTo="/expenses" />);
    expect(screen.getByRole("link", { name: "New fund" })).toHaveAttribute("href", "/budget?tab=saving");
  });
});

describe("AddEntryTabs", () => {
  it("starts on Expense and switches to Saving", () => {
    render(<AddEntryTabs returnTo="/expenses" expense={<p>expense form</p>} saving={<p>saving form</p>} />);
    expect(screen.getByRole("tab", { name: "Expense" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("expense form")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Saving" }));
    expect(screen.getByText("saving form")).toBeInTheDocument();
    expect(screen.queryByText("expense form")).toBeNull();
  });
});
