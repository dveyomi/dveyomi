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

describe("FundForm", () => {
  it("picks the icon from the name, and saves name, target, date, icon and colour", async () => {
    render(<FundForm fund={null} suggestedColour="3" today={TODAY} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Holiday in Spain" } });
    expect(screen.getByTestId("fund-preview")).toHaveAttribute("data-icon", "plane");
    fireEvent.change(screen.getByLabelText("Target"), { target: { value: "2000" } });
    fireEvent.change(screen.getByLabelText("By"), { target: { value: "2027-06-30" } });
    expect(screen.getByText("About £334 a month gets you there by June 2027.")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add fund" })));
    expect(actions.saveFundAction).toHaveBeenCalledWith(null, {
      name: "Holiday in Spain",
      targetPence: 200000,
      targetDate: "2027-06-30",
      icon: "plane",
      colour: "3",
    });
    expect(router.push).toHaveBeenCalledWith("/budget?tab=saving");
  });

  it("edits a fund, keeping its saved look, and shows a refusal on the name", async () => {
    actions.saveFundAction.mockResolvedValue({ error: "You already have a fund called Car.", field: "name" });
    render(<FundForm fund={taiwan} suggestedColour="3" today={TODAY} />);
    expect(screen.getByLabelText("Name")).toHaveValue("Taiwan");
    expect(within(screen.getByRole("group", { name: "Colour" })).getByRole("radio", { checked: true })).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save changes" })));
    expect(actions.saveFundAction).toHaveBeenCalledWith("tw", expect.objectContaining({ icon: "plane", colour: "1" }));
    expect(screen.getByText("You already have a fund called Car.")).toBeInTheDocument();
  });
});
