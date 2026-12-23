import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// F6 and F6b: Move money into funds, split by percentage or amount, the switch inside the split card (R53).

const actions = vi.hoisted(() => ({ confirmSavingsAction: vi.fn() }));
vi.mock("@/app/(app)/budget/fundActions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { MoveToFunds, type MoveRow } from "./MoveToFunds";
import { SAVING_TOAST } from "./fundToast";

const rows: MoveRow[] = [
  { id: "e", name: "Emergency savings", icon: "shield", colour: 5 },
  { id: "i", name: "Investment", icon: "chart", colour: 2 },
  { id: "jp", name: "Japan trip", flag: "🇯🇵" },
];
const prompt = { periodId: "p1", start: "2026-11-24", end: "2026-12-23", savingsPence: 40000, prefillFrom: "last_period" as const };

beforeEach(() => {
  window.sessionStorage.clear();
  actions.confirmSavingsAction.mockReset();
  router.push.mockReset();
});

describe("F6 · by percentage", () => {
  const prefill = [
    { fundId: "e", amountPence: 20000 },
    { fundId: "i", amountPence: 8000 },
    { fundId: "jp", amountPence: 12000 },
  ];

  it("opens on Percentage when the last split was in whole steps, with 0/20/30/50 pills per row", () => {
    render(<MoveToFunds prompt={{ ...prompt, prefill }} rows={rows} />);
    expect(screen.getByRole("heading", { name: "Move to funds" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Waiting to be moved" })).toHaveTextContent("£400.00");
    const card = screen.getByRole("region", { name: "Split it across funds and trips" });
    expect(within(card).getByRole("radio", { name: "Percentage" })).toHaveAttribute("aria-checked", "true");
    const emergency = within(card).getByRole("radiogroup", { name: "Share for Emergency savings" });
    expect(within(emergency).getAllByRole("radio").map((r) => r.textContent)).toEqual(["0%", "20%", "30%", "50%"]);
    expect(within(emergency).getByRole("radio", { name: "50%" })).toHaveAttribute("aria-checked", "true");
    expect(within(card).getByText("£200.00")).toBeInTheDocument();
    expect(card).toHaveTextContent("All moved");
    expect(card).toHaveTextContent("100% · £400.00");
  });

  it("says what's still to move and keeps Move off until it all adds up", () => {
    render(<MoveToFunds prompt={{ ...prompt, prefill }} rows={rows} />);
    const investment = screen.getByRole("radiogroup", { name: "Share for Investment" });
    fireEvent.click(within(investment).getByRole("radio", { name: "0%" }));
    expect(screen.getByText("£80.00 still to move")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move £400.00" })).toBeDisabled();
  });

  it("moves it, keeps the toast for Saving and goes back there", async () => {
    actions.confirmSavingsAction.mockResolvedValue({ undoId: "u1" });
    render(<MoveToFunds prompt={{ ...prompt, prefill }} rows={rows} />);
    fireEvent.click(screen.getByRole("button", { name: "Move £400.00" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/budget?tab=saving"));
    expect(actions.confirmSavingsAction).toHaveBeenCalledWith("p1", [
      { fundId: "e", amountPence: 20000 },
      { fundId: "i", amountPence: 8000 },
      { fundId: "jp", amountPence: 12000 },
    ]);
    expect(JSON.parse(window.sessionStorage.getItem(SAVING_TOAST)!)).toEqual({
      kind: "split",
      undoId: "u1",
      amountPence: 40000,
      names: ["Emergency savings", "Investment", "Japan trip"],
    });
  });

  it("shows a refusal on the screen", async () => {
    actions.confirmSavingsAction.mockResolvedValue({ error: "These savings have already been moved." });
    render(<MoveToFunds prompt={{ ...prompt, prefill }} rows={rows} />);
    fireEvent.click(screen.getByRole("button", { name: "Move £400.00" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("These savings have already been moved.");
  });
});

describe("F6b · by amount", () => {
  it("opens on Amount when the last split isn't in the pills' steps, each row with its share beside it", () => {
    render(<MoveToFunds prompt={{ ...prompt, prefill: [{ fundId: "e", amountPence: 25000 }, { fundId: "i", amountPence: 15000 }] }} rows={rows} />);
    expect(screen.getByRole("radio", { name: "Amount" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("textbox", { name: "Amount for Emergency savings" })).toHaveValue("£250.00");
    expect(screen.getByText("63% of £400")).toBeInTheDocument();
  });

  it("switching keeps the split", () => {
    render(<MoveToFunds prompt={{ ...prompt, prefill: [{ fundId: "e", amountPence: 20000 }, { fundId: "jp", amountPence: 20000 }] }} rows={rows} />);
    fireEvent.click(screen.getByRole("radio", { name: "Amount" }));
    expect(screen.getByRole("textbox", { name: "Amount for Emergency savings" })).toHaveValue("£200.00");
    expect(screen.getAllByText("50% of £400")).toHaveLength(2);
    fireEvent.change(screen.getByRole("textbox", { name: "Amount for Investment" }), { target: { value: "50" } });
    expect(screen.getByText("£50.00 more than is waiting")).toBeInTheDocument();
  });

  it("Amount → Percentage keeps £100/£200 of £300 as typed, says so, and moves exactly those", async () => {
    actions.confirmSavingsAction.mockResolvedValue({ undoId: "u1" });
    const three = { ...prompt, savingsPence: 30000, prefill: [{ fundId: "e", amountPence: 10000 }, { fundId: "i", amountPence: 20000 }] };
    render(<MoveToFunds prompt={three} rows={rows} />);
    fireEvent.click(screen.getByRole("radio", { name: "Percentage" }));
    expect(screen.getByText("Your amounts are kept as typed. Pick a share to change one.")).toBeInTheDocument();
    const card = screen.getByRole("region", { name: "Split it across funds and trips" });
    expect(within(card).getByText("£100.00")).toBeInTheDocument();
    expect(within(card).getByText("£200.00")).toBeInTheDocument();
    expect(screen.getByText("All moved")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Move £300.00" }));
    await waitFor(() =>
      expect(actions.confirmSavingsAction).toHaveBeenCalledWith("p1", [
        { fundId: "e", amountPence: 10000 },
        { fundId: "i", amountPence: 20000 },
      ]),
    );
  });

  it("picking a share after that changes only that row", () => {
    const three = { ...prompt, savingsPence: 30000, prefill: [{ fundId: "e", amountPence: 10000 }, { fundId: "i", amountPence: 20000 }] };
    render(<MoveToFunds prompt={three} rows={rows} />);
    fireEvent.click(screen.getByRole("radio", { name: "Percentage" }));
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Share for Japan trip" })).getByRole("radio", { name: "20%" }));
    const card = screen.getByRole("region", { name: "Split it across funds and trips" });
    expect(within(card).getByText("£100.00")).toBeInTheDocument();
    expect(within(card).getByText("£200.00")).toBeInTheDocument();
    expect(within(card).getByText("£60.00")).toBeInTheDocument();
    expect(screen.getByText("£60.00 more than is waiting")).toBeInTheDocument();
  });

  it("with nothing to go on, puts it all in the first fund", () => {
    render(<MoveToFunds prompt={{ ...prompt, prefill: [], prefillFrom: "none" }} rows={rows} />);
    expect(screen.getByRole("textbox", { name: "Amount for Emergency savings" })).toHaveValue("£400.00");
    expect(screen.getByRole("button", { name: "Move £400.00" })).toBeEnabled();
  });
});

describe("which trips' pots F6 lists", () => {
  it("only trips still to come, soonest first: the one being spent is said on Saving, not filled here", async () => {
    const { tripPotsToFill } = await import("./tripPots");
    const trip = (id: string, startDate: string, fundId: string | null = id) => ({ id, name: id, flag: null, startDate, endDate: "2027-12-31", fundId });
    expect(tripPotsToFill([trip("now", "2026-12-01"), trip("later", "2027-06-01"), trip("soon", "2027-04-13"), trip("nopot", "2027-05-01", null)], "2026-12-13").map((t) => t.id)).toEqual(["soon", "later"]);
  });
});
