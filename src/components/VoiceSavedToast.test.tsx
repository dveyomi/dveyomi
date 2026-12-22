import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ removeExpenseAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/actions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { VoiceSavedToast } from "./VoiceSavedToast";

beforeEach(() => {
  actions.removeExpenseAction.mockReset().mockResolvedValue({});
  router.push.mockReset();
  window.sessionStorage.clear();
});
afterEach(() => window.history.replaceState(null, "", "/"));

describe("VoiceSavedToast (B1s, H3-11s)", () => {
  it("at home says how many and how much, and where they are; the address loses its toast", () => {
    window.history.replaceState(null, "", "/expenses?saved=6&total=9484&on=2026-12-12");
    render(<VoiceSavedToast />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("6 expenses saved · £94.84");
    expect(toast).toHaveTextContent("They're in Recent, dated Sat 12 Dec");
    expect(window.location.search).toBe("");
  });

  it("on a trip says where each one went", () => {
    window.history.replaceState(null, "", "/expenses/trips/t?view=expenses&saved=9&total=4421&toTrip=8&toBudget=1");
    render(<VoiceSavedToast tripName="Taiwan" />);
    expect(screen.getByRole("status")).toHaveTextContent("9 expenses saved · £44.21");
    expect(screen.getByRole("status")).toHaveTextContent("8 to your Taiwan trip · 1 to your budget");
    expect(window.location.search).toBe("?view=expenses");
  });

  it("Undo removes the ones just saved and goes back to the check screen", async () => {
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a", "b"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=2&total=500");
    render(<VoiceSavedToast />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["a"], ["b"]]);
    expect(router.push).toHaveBeenCalledWith("/expenses/voice?again=1");
  });

  it("shows nothing without a save, and no Undo when nothing was kept", () => {
    window.history.replaceState(null, "", "/expenses");
    const { unmount } = render(<VoiceSavedToast />);
    expect(screen.queryByRole("status")).toBeNull();
    unmount();
    window.history.replaceState(null, "", "/expenses?saved=1&total=500");
    render(<VoiceSavedToast />);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("Undo stops at the first delete that fails, says so, and stays on Expenses", async () => {
    actions.removeExpenseAction.mockResolvedValueOnce({}).mockResolvedValueOnce({ error: "Couldn't delete the expense. Try again." });
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a", "b", "c"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=3&total=900");
    render(<VoiceSavedToast />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["a"], ["b"]]);
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Couldn't delete the expense. Try again.");
    expect(screen.getByRole("status")).toHaveTextContent("1 of 3 removed. Tap Undo to try again");
  });

  it("the failed Undo stays on screen until tried again, with no tick (R131: errors don't time out)", async () => {
    actions.removeExpenseAction.mockResolvedValueOnce({}).mockResolvedValueOnce({ error: "Couldn't delete the expense. Try again." });
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a", "b", "c"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=3&total=900");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<VoiceSavedToast />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      });
      act(() => vi.advanceTimersByTime(60_000));
      const toast = screen.getByRole("status");
      expect(toast).toHaveTextContent("Couldn't delete the expense. Try again.");
      expect(toast.querySelector("[data-check]")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("a second failure shows again, as a new toast", async () => {
    const failed = { error: "Couldn't delete the expense. Try again." };
    actions.removeExpenseAction.mockResolvedValueOnce(failed).mockResolvedValueOnce(failed);
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a", "b"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=2&total=500");
    render(<VoiceSavedToast />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["a"], ["a"]]);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing was removed. Tap Undo to try again");
  });

  it("the saved toast goes after 8 s", () => {
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=1&total=500");
    vi.useFakeTimers();
    try {
      render(<VoiceSavedToast />);
      expect(screen.getByRole("status")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(8_000));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("trying Undo again removes only what is left, then goes back to the check screen", async () => {
    actions.removeExpenseAction.mockResolvedValueOnce({}).mockResolvedValueOnce({ error: "Couldn't delete the expense. Try again." });
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a", "b", "c"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=3&total=900");
    render(<VoiceSavedToast />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    actions.removeExpenseAction.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["b"], ["c"]]);
    expect(router.push).toHaveBeenCalledWith("/expenses/voice?again=1");
  });

  it("counts one already deleted elsewhere as removed, so Undo never gets stuck on it", async () => {
    actions.removeExpenseAction.mockResolvedValueOnce({ error: "That expense isn't there any more.", gone: true }).mockResolvedValueOnce({});
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a", "b"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=2&total=500");
    render(<VoiceSavedToast />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["a"], ["b"]]);
    expect(router.push).toHaveBeenCalledWith("/expenses/voice?again=1");
  });
});
