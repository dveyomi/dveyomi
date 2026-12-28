import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const action = vi.hoisted(() => ({ coverOverspendAction: vi.fn(), moveMoneyAction: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }));
vi.mock("@/app/(app)/budget/cover/actions", () => action);
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { CoverOverspend } from "./CoverOverspend";
import { BUDGET_TOAST } from "./budgetToast";

const G = "33333333-3333-4333-8333-333333333333";
const T = "44444444-4444-4444-8444-444444444444";
const categories = [
  { id: G, name: "Grocery", icon: "cart" as const, tone: 6 as const, leftPence: 1160, sparePence: 1160 },
  { id: T, name: "Transport", icon: "bus" as const, tone: 1 as const, leftPence: 200, sparePence: 200 },
];
const funds = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Emergency savings", balancePence: 190000, icon: "umbrella", colour: "3", kind: "saving" as const },
  { id: "22222222-2222-4222-8222-222222222222", name: "Holiday", balancePence: 5000, icon: null, colour: null, kind: "saving" as const },
];
// D13's figures: Eating out £60.00 over and Shopping £24.20 over, £84.20 in all.
const base = {
  over: [
    { name: "Eating out", overPence: 6000 },
    { name: "Shopping", overPence: 2420 },
  ],
  categories,
  funds,
};

beforeEach(() => action.coverOverspendAction.mockReset().mockResolvedValue({ error: "" }));

describe("Cover the overspend (D13)", () => {
  it("takes it first from categories with money left, then from savings, all covered", () => {
    render(<CoverOverspend {...base} />);
    expect(screen.getByRole("heading", { level: 1, name: "Cover the overspend" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/budget");
    // D13's figure is the over categories' total, not D10's whole-budget figure, so it says so.
    expect(screen.getByText("Categories over by")).toBeInTheDocument();
    expect(screen.queryByText("Over budget by")).toBeNull();
    expect(screen.getByText("Eating out £60.00 over · Shopping £24.20 over")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Take it from" })).toBeInTheDocument();
    expect(screen.getByLabelText("Grocery")).toHaveValue("£11.60");
    expect(screen.getByText("all £11.60 left")).toBeInTheDocument();
    expect(screen.getByLabelText("Transport")).toHaveValue("£2.00");
    expect(screen.getByLabelText("Emergency savings")).toHaveValue("£70.60");
    expect(screen.getByText("of £1,900 saved")).toBeInTheDocument();
    expect(screen.getByLabelText("Holiday")).toHaveValue("");
    expect(screen.getByText("All covered")).toBeInTheDocument();
    expect(screen.getByText("£84.20 of £84.20")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Leave it: take it off the next budget" })).toHaveAttribute("href", "/budget");
  });

  it("says a category's money is spare after bills when some is held for bills still due", () => {
    const S = "55555555-5555-4555-8555-555555555555";
    const subs = { id: S, name: "Subscriptions", icon: "repeat" as const, tone: 2 as const, leftPence: 6000, sparePence: 3702 };
    render(<CoverOverspend {...base} categories={[subs]} funds={[]} />);
    expect(screen.getByLabelText("Subscriptions")).toHaveValue("£37.02");
    expect(screen.getByText("£37.02 spare after bills")).toBeInTheDocument();
    expect(screen.queryByText(/£37.02 left/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Subscriptions"), { target: { value: "60" } });
    expect(screen.getByLabelText("Subscriptions")).toHaveAccessibleDescription("Subscriptions can spare £37.02 (£22.98 is for bills still due).");
  });

  it("moves each source's share in one go", async () => {
    render(<CoverOverspend {...base} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £84.20" })));
    expect(action.coverOverspendAction).toHaveBeenCalledWith([
      { categoryId: G, amountPence: 1160 },
      { categoryId: T, amountPence: 200 },
      { fundId: funds[0].id, amountPence: 7060 },
    ]);
  });

  it("a category can't give more than it has left", () => {
    render(<CoverOverspend {...base} />);
    fireEvent.change(screen.getByLabelText("Grocery"), { target: { value: "20" } });
    expect(screen.getByLabelText("Grocery")).toHaveAccessibleDescription("That category only has £11.60 left.");
    expect(screen.getByText("£11.60 left")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Move / })).toBeDisabled();
  });

  it("says what is still to cover, and refuses more than the overspend or a fund holds", () => {
    render(<CoverOverspend {...base} />);
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "50" } });
    expect(screen.getByText("£20.60 still to cover")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Holiday"), { target: { value: "40" } });
    expect(screen.getByText("£19.40 more than you’re over")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move £103.60" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Holiday"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "2000" } });
    expect(screen.getByRole("button", { name: /^Move / })).toBeDisabled();
    expect(screen.getByLabelText("Emergency savings")).toHaveAccessibleDescription("You can't withdraw more than the fund holds (£1,900.00).");
  });

  it("the button says what it will move: less when the sources hold less, or the user lowers an amount", async () => {
    const { unmount } = render(<CoverOverspend {...base} categories={[]} funds={[{ ...funds[1], balancePence: 5000 }]} />);
    expect(screen.getByRole("button", { name: "Move £50.00" })).toBeEnabled();
    unmount();
    render(<CoverOverspend {...base} />);
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "40" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £53.60" })));
    expect(action.coverOverspendAction).toHaveBeenCalledWith([
      { categoryId: G, amountPence: 1160 },
      { categoryId: T, amountPence: 200 },
      { fundId: funds[0].id, amountPence: 4000 },
    ]);
  });

  it("with nothing to take it from, says it comes off the next budget", () => {
    render(<CoverOverspend {...base} categories={[]} funds={[]} />);
    expect(screen.getByText("Nothing to take it from. If you leave it, it comes off your next budget.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Move/ })).toBeNull();
  });
});

describe("Cover the overspend when there isn't enough (D13p, R137)", () => {
  it("leads the last row with what's still over and puts what it covers on the button", () => {
    render(<CoverOverspend {...base} over={[{ name: "Eating out", overPence: 6000 }, { name: "Shopping", overPence: 3200 }]} funds={[]} />);
    // £92.00 over, only £13.60 to take: Grocery £11.60 and Transport £2.00.
    expect(screen.getByText("Still over")).toBeInTheDocument();
    expect(screen.getByText("Comes off your next budget")).toBeInTheDocument();
    // In ink, as D13p draws it: what's still over is information, not an error.
    expect(screen.getByText("£78.40")).not.toHaveClass("text-danger-fg");
    expect(screen.queryByText(/still to cover/)).toBeNull();
    expect(screen.queryByText(/ of £92.00/)).toBeNull();
    expect(screen.getByRole("button", { name: "Move £13.60" })).toBeEnabled();
    expect(screen.getByRole("link", { name: "Leave it: take it off the next budget" })).toBeInTheDocument();
  });
});

describe("Move money into one category (D13o, from the ⋯ menu)", () => {
  const E = "66666666-6666-4666-8666-666666666666";
  const S = "77777777-7777-4777-8777-777777777777";
  const H = "88888888-8888-4888-8888-888888888888";
  const target = { id: E, name: "Eating out & Socialising", overPence: 1240, spentPence: 17240, allocatedPence: 16000 };
  const sources = [
    { id: S, name: "Shopping", icon: "bag" as const, tone: 7 as const, leftPence: 6570, sparePence: 6570 },
    { id: H, name: "Health and fitness", icon: "dumbbell" as const, tone: 3 as const, leftPence: 4000, sparePence: 4000 },
  ];
  beforeEach(() => {
    action.moveMoneyAction.mockReset();
    router.push.mockReset();
    sessionStorage.clear();
  });

  it("is headed by the one category over its limit, fills from the first source and has no Leave it", () => {
    render(<CoverOverspend over={[]} target={target} categories={sources} funds={[funds[0]]} />);
    expect(screen.getByRole("heading", { level: 1, name: "Move money" })).toBeInTheDocument();
    expect(screen.getByText("Over its limit by")).toBeInTheDocument();
    expect(screen.getByText("Eating out & Socialising · £172.40 of £160")).toBeInTheDocument();
    expect(screen.getByLabelText("Shopping")).toHaveValue("£12.40");
    expect(screen.getByText("of £65.70 left")).toBeInTheDocument();
    expect(screen.getByLabelText("Health and fitness")).toHaveValue("");
    expect(screen.getByText("£40.00 left")).toBeInTheDocument();
    expect(screen.getByText("of £1,900 saved")).toBeInTheDocument();
    expect(screen.getByText("All covered")).toBeInTheDocument();
    expect(screen.getByText("£12.40 of £12.40")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Leave it/ })).toBeNull();
  });

  it("moves into the category, keeps D1m's toast for the budget and opens it", async () => {
    action.moveMoneyAction.mockResolvedValue({ moved: { moveId: "m1", categoryId: E, amountPence: 1240 } });
    render(<CoverOverspend over={[]} target={target} categories={sources} funds={[]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £12.40" })));
    expect(action.moveMoneyAction).toHaveBeenCalledWith(E, [{ categoryId: S, amountPence: 1240 }]);
    expect(JSON.parse(sessionStorage.getItem(BUDGET_TOAST)!)).toEqual({
      kind: "moved",
      moveId: "m1",
      categoryId: E,
      amountPence: 1240,
      to: "Eating out & Socialising",
      from: ["Shopping"],
      categorySources: 1,
    });
    expect(router.push).toHaveBeenCalledWith("/budget");
  });

  it("a category not over opens empty, headed by what it has left, with no covered line", () => {
    render(<CoverOverspend over={[]} target={{ ...target, overPence: 0, spentPence: 5000 }} categories={sources} funds={[]} />);
    expect(screen.getByText("Eating out & Socialising")).toBeInTheDocument();
    expect(screen.getByText("£50.00 of £160")).toBeInTheDocument();
    expect(screen.getByLabelText("Shopping")).toHaveValue("");
    expect(screen.queryByText("All covered")).toBeNull();
    fireEvent.change(screen.getByLabelText("Shopping"), { target: { value: "20" } });
    expect(screen.getByRole("button", { name: "Move £20.00" })).toBeEnabled();
  });

  it("says why on the screen when the move is refused", async () => {
    action.moveMoneyAction.mockResolvedValue({ error: "That category only has £65.70 left." });
    render(<CoverOverspend over={[]} target={target} categories={sources} funds={[]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £12.40" })));
    expect(screen.getByRole("alert")).toHaveTextContent("That category only has £65.70 left.");
    expect(router.push).not.toHaveBeenCalled();
  });
});
