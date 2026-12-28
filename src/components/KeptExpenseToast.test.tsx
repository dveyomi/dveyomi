import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ undoDeleteExpenseAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/actions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { KeptExpenseToast } from "./KeptExpenseToast";
import { keepExpenseToast } from "./expenseToast";

const deleted = { transaction: { id: "t1" } };

beforeEach(() => {
  window.history.replaceState(null, "", "/expenses");
  actions.undoDeleteExpenseAction.mockReset().mockResolvedValue({});
  router.refresh.mockReset();
  window.sessionStorage.clear();
});

describe("KeptExpenseToast (B1d)", () => {
  it("shows the deleted toast once, with the expense, its date and category, and Undo", () => {
    keepExpenseToast({ kind: "deleted", name: "Waitrose", amountPence: 1250, date: "2026-12-10", categoryName: "Grocery", deleted }, "/expenses");
    render(<KeptExpenseToast today="2026-12-13" />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Deleted · Waitrose £12.50");
    expect(toast).toHaveTextContent("Thu 10 Dec · Grocery");
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    // Taken once: a reload doesn't show it again.
    expect(window.sessionStorage.getItem("pocket:expense-toast")).toBeNull();
  });

  it("drops a toast kept for another screen, so it never turns up later (B1d)", () => {
    keepExpenseToast({ kind: "deleted", name: "Waitrose", amountPence: 1250, date: "2026-12-10", categoryName: "Grocery", deleted }, "/budget/grocery");
    render(<KeptExpenseToast today="2026-12-13" />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(window.sessionStorage.getItem("pocket:expense-toast")).toBeNull();
  });

  it("drops a kept toast after half a minute, and matches the path without its query", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    keepExpenseToast({ kind: "deleted", name: "Waitrose", amountPence: 1250, date: "2026-12-10", categoryName: "Grocery", deleted }, "/expenses?view=analytics");
    now.mockReturnValue(1_000_000 + 31_000);
    render(<KeptExpenseToast today="2026-12-13" />);
    expect(screen.queryByRole("status")).toBeNull();
    now.mockReturnValue(1_000_000);
    keepExpenseToast({ kind: "deleted", name: "Waitrose", amountPence: 1250, date: "2026-12-10", categoryName: "Grocery", deleted }, "/expenses?view=analytics");
    render(<KeptExpenseToast today="2026-12-13" />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    now.mockRestore();
  });

  it("shows nothing without a kept toast", () => {
    render(<KeptExpenseToast today="2026-12-13" />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("Undo puts it back and refreshes the screen", async () => {
    keepExpenseToast({ kind: "deleted", name: "Waitrose", amountPence: 1250, date: "2026-12-10", categoryName: "Grocery", deleted }, "/expenses");
    render(<KeptExpenseToast today="2026-12-13" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(actions.undoDeleteExpenseAction).toHaveBeenCalledWith(deleted);
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("an Undo that fails is said on the screen, not in a toast (R131)", async () => {
    actions.undoDeleteExpenseAction.mockResolvedValue({ error: "This expense can't be put back any more." });
    keepExpenseToast({ kind: "deleted", name: "Waitrose", amountPence: 1250, date: "2026-12-10", categoryName: "Grocery", deleted }, "/expenses");
    render(<KeptExpenseToast today="2026-12-13" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent("This expense can't be put back any more.");
  });
});
