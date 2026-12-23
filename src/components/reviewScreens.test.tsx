import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CategoryFigure, Period } from "@/lib/calc";
import type { CategoryRow } from "@/lib/data/types";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { LeftoverSplit, ReviewOutcomeView, ReviewQuestion } from "./ReviewScreens";

const period: Period = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
const cat = (id: string, name: string, icon: string): CategoryRow => ({ id, name, kind: "want", icon, colour: null, removed_from: null, user_id: "u" });
const categories = [cat("eat", "Eating out & Socialising", "utensils"), cat("groc", "Grocery", "cart")];
const fig = (categoryId: string, allocatedPence: number, spentPence: number): CategoryFigure => ({
  categoryId,
  kind: "want",
  allocatedPence,
  spentPence,
  leftPence: allocatedPence - spentPence,
  overPence: Math.max(0, spentPence - allocatedPence),
  noBudget: false,
});
const figures = [fig("eat", 16000, 18200), fig("groc", 40000, 36000)];
const funds = [
  { id: "f1", name: "Emergency savings", kind: "saving" as const, icon: null, colour: null },
  { id: "f2", name: "Japan", kind: "trip" as const, icon: null, colour: null },
];
const suggestions = [{ categoryId: "eat", name: "Eating out & Socialising", kind: "want" as const, currentPence: 16000, suggestedPence: 18000 }];

const question = {
  periodId: "p1",
  period,
  resultPence: 37383,
  spentPence: 351240,
  poolPence: 388623,
  categories,
  figures,
  funds,
  suggestions,
};

describe("Budget review (D9, D9s)", () => {
  const record = vi.fn();
  beforeEach(() => {
    record.mockReset().mockResolvedValue({ error: "" });
    router.push.mockReset();
  });

  it("asks where the rest should go: Next budget (Default), Emergency savings (Suggested), Split it", () => {
    render(<ReviewQuestion {...question} record={record} />);
    expect(screen.getByRole("heading", { level: 1, name: "Budget review" })).toBeInTheDocument();
    expect(screen.getByText("24 Nov – 23 Dec")).toBeInTheDocument();
    expect(screen.getByText("Left over")).toBeInTheDocument();
    expect(screen.getByText("£373.83")).toBeInTheDocument();
    expect(screen.getByText("You spent £3,512.40 of £3,886.23")).toBeInTheDocument();
    const group = screen.getByRole("radiogroup", { name: "Where should the rest go?" });
    const choices = within(group).getAllByRole("radio");
    expect(choices.map((c) => c.textContent)).toEqual(["Next budgetDefault", "Emergency savingsSuggested", "Split it"]);
    expect(choices[0]).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Carry over £373.83" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Decide later" })).toBeInTheDocument();
  });

  it("Carry over records the next budget", async () => {
    render(<ReviewQuestion {...question} record={record} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Carry over £373.83" })));
    expect(record).toHaveBeenCalledWith({ destination: "next_period" });
  });

  it("picking the fund moves it there", async () => {
    render(<ReviewQuestion {...question} record={record} />);
    fireEvent.click(screen.getByRole("radio", { name: /Emergency savings/ }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move £373.83 to Emergency savings" })));
    expect(record).toHaveBeenCalledWith({ destination: "fund", fundId: "f1" });
  });

  it("D9s: Split it makes the button 'Split £373.83', which opens D9d", () => {
    render(<ReviewQuestion {...question} record={record} />);
    fireEvent.click(screen.getByRole("radio", { name: "Split it" }));
    fireEvent.click(screen.getByRole("button", { name: "Split £373.83" }));
    expect(router.push).toHaveBeenCalledWith("/review/split");
    expect(record).not.toHaveBeenCalled();
  });

  it("Decide later goes back to the budget, recording nothing", () => {
    render(<ReviewQuestion {...question} record={record} />);
    fireEvent.click(screen.getByRole("button", { name: "Decide later" }));
    expect(router.push).toHaveBeenCalledWith("/budget");
    expect(record).not.toHaveBeenCalled();
  });

  it("shows how each category did, with the raise tip under the one that went over", () => {
    render(<ReviewQuestion {...question} record={record} />);
    const card = screen.getByRole("region", { name: "How each category did" });
    expect(within(card).getByText("£182.00 of £160.00")).toBeInTheDocument();
    expect(within(card).getByText("£22.00 over")).toBeInTheDocument();
    expect(within(card).getByText("£40.00 left")).toBeInTheDocument();
    expect(within(card).getByText("Eating out & Socialising went £22 over. Plan £180 next time?")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Use £180" })).toHaveAttribute("href", "/budget/edit?from=review&category=eat&amount=18000");
    expect(within(card).getByRole("link", { name: "See all" })).toHaveAttribute("href", "/expenses?view=analytics");
  });

  it("says where the left-over came from, one line per paused payment, no £0 line (R130)", () => {
    const sources = [
      { kind: "unspent_categories" as const, amountPence: 29883 },
      { kind: "freed_by_pause" as const, amountPence: 4000 },
      { kind: "previously_unassigned" as const, amountPence: 3500 },
    ];
    render(<ReviewQuestion {...question} sources={sources} freed={[{ ruleId: "g", name: "Gym", pence: 4000 }]} record={record} />);
    const lines = screen.getByRole("list", { name: "Where it came from" });
    expect(within(lines).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Not spent in categories£298.83",
      "Freed by paused payments · Gym£40.00",
      "Kept from an earlier budget£35.00",
    ]);
  });

  it("leaves out a source with nothing in it", () => {
    render(<ReviewQuestion {...question} sources={[{ kind: "unspent_categories", amountPence: 37383 }, { kind: "previously_unassigned", amountPence: 0 }]} freed={[]} record={record} />);
    expect(within(screen.getByRole("list", { name: "Where it came from" })).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByText("Kept from an earlier budget")).toBeNull();
  });

  it("an overspend asks where it should come from", async () => {
    render(<ReviewQuestion {...question} resultPence={-8420} record={record} />);
    expect(screen.getByText("Over budget by")).toBeInTheDocument();
    expect(screen.getByText("£84.20")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Take £84.20 from next budget" })));
    expect(record).toHaveBeenCalledWith({ destination: "next_period" });
  });
});

describe("Review done (D9c) and coming back later (D9r)", () => {
  const outcome = {
    periodId: "p1",
    period,
    spentPence: 351240,
    totalPence: 388623,
    leftoverPence: 37383,
    moves: [{ destination: "next_period" as const, fundName: null, amountPence: 37383 }],
    canUndo: true,
    categories,
    figures,
    suggestions,
  };

  it("D9c: the green line and a toast with Undo", async () => {
    const undo = vi.fn().mockResolvedValue(undefined);
    render(<ReviewOutcomeView outcome={outcome} justDone undo={undo} />);
    expect(screen.getByText("You spent")).toBeInTheDocument();
    expect(screen.getByText("of £3,886.23 · 24 Nov – 23 Dec")).toBeInTheDocument();
    expect(screen.getByText("£373.83 left over, carried into your next budget")).toBeInTheDocument();
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("£373.83 carried into your next budget");
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(undo).toHaveBeenCalled();
  });

  it("D9c: the toast sits 24 from the bottom (no nav here), closes on Undo and goes after 8 s", async () => {
    const undo = vi.fn().mockResolvedValue({ error: "Couldn't undo that. Try again." });
    const { unmount } = render(<ReviewOutcomeView outcome={outcome} justDone undo={undo} />);
    expect(screen.getByRole("status")).toHaveClass("fixed", "bottom-toast");
    await act(async () => fireEvent.click(within(screen.getByRole("status")).getByRole("button", { name: "Undo" })));
    expect(screen.queryByRole("status")).toBeNull();
    // A failed Undo is said on the screen, where it stays (R131 rule 3).
    expect(screen.getByText("Couldn't undo that. Try again.")).toBeInTheDocument();
    unmount();
    vi.useFakeTimers();
    try {
      render(<ReviewOutcomeView outcome={outcome} justDone undo={undo} />);
      act(() => vi.advanceTimersByTime(7_999));
      expect(screen.getByRole("status")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("D9c: another budget's review done on the same screen shows its own toast", () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<ReviewOutcomeView outcome={outcome} justDone undo={vi.fn()} />);
      act(() => vi.advanceTimersByTime(8_500));
      expect(screen.queryByRole("status")).toBeNull();
      rerender(<ReviewOutcomeView outcome={{ ...outcome, periodId: "p2" }} justDone undo={vi.fn()} />);
      expect(screen.getByRole("status")).toHaveTextContent("£373.83 carried into your next budget");
    } finally {
      vi.useRealTimers();
    }
  });

  it("D9r: a quiet row, no toast", () => {
    render(<ReviewOutcomeView outcome={outcome} justDone={false} undo={vi.fn()} />);
    expect(screen.getByText("£373.83 left over")).toBeInTheDocument();
    expect(screen.getByText("Carried into next budget")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
});

describe("Split it (D9d)", () => {
  const split = vi.fn();
  beforeEach(() => split.mockReset().mockResolvedValue({ error: "" }));

  it("starts with everything in the next budget, all split", () => {
    render(<LeftoverSplit periodId="p1" period={period} totalPence={37383} funds={funds} split={split} />);
    expect(screen.getByRole("heading", { level: 1, name: "Split it" })).toBeInTheDocument();
    expect(screen.getByText("Anything you don’t split stays in your next budget.")).toBeInTheDocument();
    expect(screen.getByLabelText("Next budget")).toHaveValue("£373.83");
    expect(screen.getByText("All split")).toBeInTheDocument();
    expect(screen.getByText("100% · £373.83")).toBeInTheDocument();
  });

  it("splits by amount; what isn't given to a fund stays in the next budget", async () => {
    render(<LeftoverSplit periodId="p1" period={period} totalPence={37383} funds={funds} split={split} />);
    fireEvent.change(screen.getByLabelText("Next budget"), { target: { value: "173.83" } });
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "120" } });
    expect(screen.getByText("£80.00 stays in your next budget")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Japan"), { target: { value: "50" } });
    expect(screen.getByText("13% of £373.83")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Split £373.83" })));
    expect(split).toHaveBeenCalledWith(37383, [
      { fundId: null, amountPence: 20383 },
      { fundId: "f1", amountPence: 12000 },
      { fundId: "f2", amountPence: 5000 },
    ]);
  });

  it("refuses more than was left over", () => {
    render(<LeftoverSplit periodId="p1" period={period} totalPence={37383} funds={funds} split={split} />);
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "100" } });
    expect(screen.getByText("£100.00 more than was left over")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Split £373.83" })).toBeDisabled();
  });

  it("Amount → Percentage keeps £100/£200 of £300 as typed, says so, and splits exactly those", async () => {
    render(<LeftoverSplit periodId="p1" period={period} totalPence={30000} funds={funds} split={split} />);
    fireEvent.change(screen.getByLabelText("Next budget"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "200" } });
    fireEvent.click(screen.getByRole("radio", { name: "Percentage" }));
    expect(screen.getByText("Your amounts are kept as typed. Type a share to change one.")).toBeInTheDocument();
    expect(screen.getByText("£100.00")).toBeInTheDocument();
    expect(screen.getByText("£200.00")).toBeInTheDocument();
    expect(screen.getByText("All split")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Split £300.00" })));
    expect(split).toHaveBeenCalledWith(30000, [
      { fundId: null, amountPence: 10000 },
      { fundId: "f1", amountPence: 20000 },
    ]);
  });

  it("typing a share after that changes only that row", () => {
    render(<LeftoverSplit periodId="p1" period={period} totalPence={30000} funds={funds} split={split} />);
    fireEvent.change(screen.getByLabelText("Next budget"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "200" } });
    fireEvent.click(screen.getByRole("radio", { name: "Percentage" }));
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "50" } });
    expect(screen.getByText("£100.00")).toBeInTheDocument();
    expect(screen.getByText("£150.00")).toBeInTheDocument();
  });

  it("by percentage, the amounts follow", () => {
    render(<LeftoverSplit periodId="p1" period={period} totalPence={37383} funds={funds} split={split} />);
    fireEvent.click(screen.getByRole("radio", { name: "Percentage" }));
    fireEvent.change(screen.getByLabelText("Next budget"), { target: { value: "50" } });
    fireEvent.change(screen.getByLabelText("Emergency savings"), { target: { value: "50" } });
    expect(screen.getAllByText("£186.92").length + screen.getAllByText("£186.91").length).toBeGreaterThan(0);
    expect(screen.getByText("All split")).toBeInTheDocument();
  });
});
