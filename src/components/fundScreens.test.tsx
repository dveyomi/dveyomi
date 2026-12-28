import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FundView } from "@/lib/data/funds";

const actions = vi.hoisted(() => ({
  saveFundAction: vi.fn(),
  addToFundAction: vi.fn(),
  withdrawFromFundAction: vi.fn(),
  moveBetweenFundsAction: vi.fn(),
}));
vi.mock("@/app/(app)/budget/fundActions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { FundForm } from "./FundForm";

const TODAY = "2026-12-13";
const taiwan: FundView = {
  id: "tw",
  name: "Taiwan",
  openingPence: 0,
  balancePence: 124000,
  targetPence: 200000,
  targetDate: "2027-06-30",
  progressPercent: 62,
  icon: "plane",
  colour: "1",
  kind: "saving",
  history: [{ date: "2026-12-01", direction: "in", amountPence: 40000, label: "contribution", refId: "m1", title: "Added", note: null, source: "added" }],
};

beforeEach(() => {
  for (const f of Object.values(actions)) f.mockReset().mockResolvedValue({});
  router.push.mockReset();
  router.refresh.mockReset();
});

describe("FundForm (F4)", () => {
  it("is New fund with Close, the icon picked from the name, Name, Colour, then Target and By in one card", async () => {
    render(<FundForm fund={null} suggestedColour="3" today={TODAY} />);
    expect(screen.getByRole("heading", { level: 1, name: "New fund" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Holiday in Spain" } });
    expect(screen.getByText("Picked from the name. Tap to change.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change icon" }).querySelector("[data-icon]") ?? screen.getByRole("button", { name: "Change icon" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Target Optional" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "By Optional" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Target Optional" }));
    const sheet = screen.getByRole("dialog", { name: "Target" });
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Target" }), { target: { value: "2000" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Target £2,000" })).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add fund" })));
    expect(actions.saveFundAction).toHaveBeenCalledWith(null, {
      name: "Holiday in Spain",
      targetPence: 200000,
      targetDate: "",
      icon: "plane",
      colour: "3",
    });
    expect(router.push).toHaveBeenCalledWith("/budget?tab=saving");
  });

  it("a fund named after a place gets the plane (F4's Taiwan)", async () => {
    render(<FundForm fund={null} suggestedColour="1" today={TODAY} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Taiwan" } });
    fireEvent.click(screen.getByRole("button", { name: "Target Optional" }));
    fireEvent.change(within(screen.getByRole("dialog", { name: "Target" })).getByRole("textbox"), { target: { value: "2000" } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add fund" })));
    expect(actions.saveFundAction).toHaveBeenCalledWith(null, expect.objectContaining({ icon: "plane" }));
  });

  it("says about how much a month gets there in a tip", () => {
    render(<FundForm fund={{ ...taiwan, balancePence: 0 }} suggestedColour="3" today={TODAY} />);
    expect(screen.getByRole("heading", { level: 1, name: "Edit fund" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "By June 2027" })).toBeInTheDocument();
    expect(screen.getByText("About £334 a month gets you there by June 2027.").closest(".bg-accent-tint")).toBeTruthy();
  });

  it("edits a fund, keeping its saved look, and shows a refusal on the name", async () => {
    actions.saveFundAction.mockResolvedValue({ error: "You already have a fund called Car.", field: "name" });
    render(<FundForm fund={taiwan} suggestedColour="3" today={TODAY} />);
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Taiwan");
    expect(within(screen.getByRole("group", { name: "Colour" })).getByRole("radio", { checked: true })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Car" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save changes" })));
    expect(actions.saveFundAction).toHaveBeenCalledWith("tw", expect.objectContaining({ icon: "plane", colour: "1" }));
    expect(screen.getByText("You already have a fund called Car.")).toBeInTheDocument();
  });
});
