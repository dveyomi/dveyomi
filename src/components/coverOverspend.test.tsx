import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const action = vi.hoisted(() => ({ coverOverspendAction: vi.fn() }));
vi.mock("@/app/(app)/budget/cover/actions", () => action);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }) }));

import { CoverOverspend } from "./CoverOverspend";

const funds = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Emergency savings", balancePence: 190000, icon: "umbrella", colour: "3", kind: "saving" as const },
  { id: "22222222-2222-4222-8222-222222222222", name: "Holiday", balancePence: 5000, icon: null, colour: null, kind: "saving" as const },
];
const base = {
  overPence: 8420,
  over: [
    { name: "Eating out", overPence: 6000 },
    { name: "Shopping", overPence: 3200 },
  ],
  funds,
};

beforeEach(() => action.coverOverspendAction.mockReset().mockResolvedValue({ error: "" }));

describe("Cover the overspend (D13)", () => {
  it("shows how far over, which categories went over, and the funds to take it from", () => {
    render(<CoverOverspend {...base} />);
    expect(screen.getByRole("heading", { level: 1, name: "Cover the overspend" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/budget");
    expect(screen.getByText("Over budget by")).toBeInTheDocument();
    expect(screen.getByText("Eating out £60.00 over · Shopping £32.00 over")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Take it from" })).toBeInTheDocument();
    expect(screen.getByLabelText("Emergency savings")).toHaveValue("£84.20");
    expect(screen.getByText("of £1,900.00 saved")).toBeInTheDocument();
    expect(screen.getByText("All covered")).toBeInTheDocument();
    expect(screen.getByText("£84.20 of £84.20")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Leave it: take it off the next budget" })).toHaveAttribute("href", "/budget");
  });

  it("says what is still to cover, and refuses more than the overspend or a fund holds", () => {
    render(<CoverOverspend {...base} />);
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "50" } });
    expect(screen.getByText("£34.20 still to cover")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Holiday"), { target: { value: "40" } });
    expect(screen.getByText("£5.80 more than you’re over")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move £90.00" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Holiday"), { target: { value: "0" } });
    expect(screen.getByText("£34.20 still to cover")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "2000" } });
    expect(screen.getByRole("button", { name: /^Move / })).toBeDisabled();
    expect(screen.getByLabelText("Emergency savings")).toHaveAccessibleDescription("You can't withdraw more than the fund holds (£1,900.00).");
  });

  it("moves each fund's share into this budget", async () => {
    render(<CoverOverspend {...base} />);
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "70.60" } });
    fireEvent.change(screen.getByLabelText("Holiday"), { target: { value: "13.60" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £84.20" })));
    expect(action.coverOverspendAction).toHaveBeenCalledWith([
      { fundId: funds[0].id, amountPence: 7060 },
      { fundId: funds[1].id, amountPence: 1360 },
    ]);
  });

  it("the button says what it will move: less when the funds hold less, or the user lowers an amount", async () => {
    const small = [{ ...funds[1], balancePence: 5000 }];
    const { unmount } = render(<CoverOverspend {...base} funds={small} />);
    expect(screen.getByRole("button", { name: "Move £50.00" })).toBeEnabled();
    unmount();
    render(<CoverOverspend {...base} />);
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "40" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £40.00" })));
    expect(action.coverOverspendAction).toHaveBeenCalledWith([{ fundId: funds[0].id, amountPence: 4000 }]);
  });

  it("with no savings, says it comes off the next budget", () => {
    render(<CoverOverspend {...base} funds={[]} />);
    expect(screen.getByText("No savings to take it from. If you leave it, it comes off your next budget.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Move/ })).toBeNull();
  });
});
