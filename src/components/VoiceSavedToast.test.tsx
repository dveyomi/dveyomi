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

  it("Undo goes back to the check screen, which removes the ones just saved (C13, R131)", async () => {
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["a", "b"], rows: [], text: "" }));
    window.history.replaceState(null, "", "/expenses?saved=2&total=500");
    render(<VoiceSavedToast />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(actions.removeExpenseAction).not.toHaveBeenCalled();
    expect(JSON.parse(window.sessionStorage.getItem("voice-last")!)).toMatchObject({ ids: ["a", "b"], undo: true });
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
});
