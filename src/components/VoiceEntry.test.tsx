import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ readVoiceAction: vi.fn(), saveVoiceEntriesAction: vi.fn(), removeExpenseAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/actions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { VoiceEntry } from "./VoiceEntry";

const categories = [
  { id: "eat", name: "Eating out & Socialising", kind: "want" as const },
  { id: "groc", name: "Grocery", kind: "need" as const },
  { id: "shop", name: "Shopping", kind: "want" as const },
  { id: "bus", name: "Transport", kind: "need" as const },
  { id: "sub", name: "Subscription", kind: "want" as const },
];
const TODAY = "2026-12-13";
const YESTERDAY = "2026-12-12";
const pot = { id: "w1", date: "2026-12-05", createdAt: "2026-12-05T08:00:00Z", localAmount: 500000, homeAmount: 12250, leftLocal: 500000, leftHome: 12250 };
const TAIWAN = { id: "trip-tw", name: "Taiwan", flag: "🇹🇼", startDate: "2026-12-04", endDate: "2027-01-15", fundId: "fund-tw" };
const home = { categories, cashSources: {}, trips: [], enabled: true, today: TODAY, period: { start: "2026-11-24", end: "2026-12-23" } };
const onTrip = { ...home, cashSources: { TWD: [pot] }, trips: [TAIWAN] };

const tesco = { name: "Tesco", paidWith: "card", currency: "GBP", amount: 3420, categoryId: "groc", date: YESTERDAY };
const uber = { name: "Uber home", paidWith: "card", currency: "GBP", amount: 1420, categoryId: "bus", date: YESTERDAY, correctedFrom: "142" };
const boots = { name: "Boots", paidWith: "card", currency: "GBP", amount: 899, categoryId: null, date: YESTERDAY, heard: "boats" };
const potato = { name: "Sweet potato", paidWith: "cash", currency: "TWD", amount: 3500, categoryId: "eat", date: YESTERDAY };
const squid = { name: "Squid", paidWith: "cash", currency: "TWD", amount: 10000, categoryId: "eat", date: YESTERDAY, heard: "squares" };
const caseRow = { name: "Phone case", paidWith: "card", currency: "GBP", amount: 1299, categoryId: "shop", date: YESTERDAY };
const spotify = { name: "Spotify", paidWith: "card", currency: "GBP", amount: 1199, categoryId: "sub", date: YESTERDAY, atHome: true };

beforeEach(() => {
  actions.readVoiceAction.mockReset().mockResolvedValue({ entries: [tesco, uber, boots] });
  actions.saveVoiceEntriesAction.mockReset().mockResolvedValue({ ids: ["t1", "t2", "t3"], tripId: null });
  actions.removeExpenseAction.mockReset().mockResolvedValue({});
  router.push.mockReset();
  window.sessionStorage.clear();
});

async function readText(text = "Yesterday. Tesco 34.20, Uber home 142, which was 14.20, and boats 8.99") {
  fireEvent.change(screen.getByLabelText("What you spent"), { target: { value: text } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Read my expenses" }));
  });
}
const rows = () => within(screen.getByRole("list", { name: "Check the expenses" })).getAllByRole("listitem");
const save = async (name: RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

describe("VoiceEntry: say it (C11, CT11)", () => {
  it("has Back, the field and what it assumes as read-only tags", () => {
    render(<VoiceEntry {...home} />);
    expect(screen.getByRole("heading", { name: "Add by voice" })).toBeInTheDocument();
    expect(screen.getByLabelText("What you spent").tagName).toBe("TEXTAREA");
    expect(screen.getByText("Today, unless you say a day")).toBeInTheDocument();
    expect(screen.getByText("Card, unless you say cash")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /unless/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Read my expenses" })).toBeDisabled();
  });

  it("on a trip names the trip and says its money is cash", () => {
    render(<VoiceEntry {...onTrip} />);
    expect(screen.getByText("Taiwan trip")).toBeInTheDocument();
    expect(screen.getByText("NT$ means cash")).toBeInTheDocument();
  });

  it("without a key, says voice isn't set up", () => {
    render(<VoiceEntry {...home} enabled={false} />);
    expect(screen.getByText(/Voice isn't set up yet/)).toBeInTheDocument();
  });
});

describe("VoiceEntry: Claude reads it (C12)", () => {
  it("shows what was said and the steps while reading, with the day it picked up", async () => {
    let finish = (_: { entries: [] }) => {};
    actions.readVoiceAction.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<VoiceEntry {...home} />);
    await readText();
    expect(screen.getByText("Yesterday. Tesco 34.20, Uber home 142, which was 14.20, and boats 8.99")).toBeInTheDocument();
    expect(screen.getByText("Sorting your expenses…")).toBeInTheDocument();
    expect(screen.getByText("You said yesterday, so they're dated Sat 12 Dec")).toBeInTheDocument();
    expect(screen.getByText("No currency said, so it's pounds, paid by card")).toBeInTheDocument();
    expect(screen.getByText("Matching each one to your categories")).toBeInTheDocument();
    expect(screen.getByText(/Only the text goes to Claude/)).toBeInTheDocument();
    // Finished, or React holds every later test's "Saving…" until it is.
    await act(async () => finish({ entries: [] }));
  });
});

describe("VoiceEntry: nothing understood (C17)", () => {
  it("quotes what was said, says why, and offers Add manually or Try again", async () => {
    actions.readVoiceAction.mockResolvedValue({ entries: [] });
    render(<VoiceEntry {...home} />);
    await readText("Um, so at the market we got some stuff");
    expect(screen.getByText("No expenses found")).toBeInTheDocument();
    expect(screen.getByText("“Um, so at the market we got some stuff”")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add manually" })).toHaveAttribute("href", "/expenses/new");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByLabelText("What you spent")).toHaveValue("Um, so at the market we got some stuff");
  });

  it("a reader's error is said on the first screen", async () => {
    actions.readVoiceAction.mockResolvedValue({ error: "We couldn't read that just now." });
    render(<VoiceEntry {...home} />);
    await readText();
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't read that just now.");
  });
});

describe("VoiceEntry: check the entries at home (C13, C14)", () => {
  it("lists each ticked with its category, what it corrected and what it heard, with the total and the budget", async () => {
    render(<VoiceEntry {...home} />);
    await readText();
    expect(screen.getByRole("heading", { name: "Check 3 expenses" })).toBeInTheDocument();
    expect(screen.getByText("Yesterday · Card")).toBeInTheDocument();
    expect(screen.getByText("£57.39")).toBeInTheDocument();
    expect(screen.getByText("From this budget")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Date for all Yesterday, 12 Dec" })).toBeInTheDocument();
    const [t, u, b] = rows();
    expect(t).toHaveTextContent("Grocery");
    expect(u).toHaveTextContent("Transport · you corrected 142 to 14.20");
    expect(b).toHaveTextContent("Boots?");
    expect(b).toHaveTextContent("Heard “boats”. Tap to check");
    expect(within(t).getByRole("checkbox", { name: "Include Tesco" })).toBeChecked();
    expect(screen.queryByText(/Trip|At home/)).toBeNull();
    fireEvent.click(within(t).getByRole("checkbox", { name: "Include Tesco" }));
    expect(screen.getByRole("button", { name: "Save 2 expenses" })).toBeInTheDocument();
  });

  it("the fix sheet's pills are the row's category, then the most used, as words (C14)", async () => {
    render(<VoiceEntry {...home} usage={{ sub: 9, bus: 5, shop: 1 }} />);
    await readText();
    fireEvent.click(within(rows()[0]).getByRole("button", { name: /Tesco/ }));
    const sheet = screen.getByRole("dialog", { name: "Check this one" });
    const pills = within(within(sheet).getByRole("group", { name: "Category" })).getAllByRole("button");
    expect(pills.map((b) => b.textContent)).toEqual(["Grocery", "Subscription", "Transport", "Shopping", "More…"]);
    expect(pills[0].querySelector("svg")).toBeNull();
  });

  it("fixes one row in its sheet, applied only on Done; Remove takes it out", async () => {
    render(<VoiceEntry {...home} />);
    await readText();
    fireEvent.click(within(rows()[2]).getByRole("button", { name: /Boots/ }));
    let sheet = screen.getByRole("dialog", { name: "Check this one" });
    expect(sheet).toHaveTextContent("Heard “boats”");
    fireEvent.change(within(sheet).getByLabelText("Name"), { target: { value: "Boots chemist" } });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(rows()[2]).not.toHaveTextContent("Boots chemist");
    fireEvent.click(within(rows()[2]).getByRole("button", { name: /Boots/ }));
    sheet = screen.getByRole("dialog", { name: "Check this one" });
    fireEvent.change(within(sheet).getByLabelText("Name"), { target: { value: "Boots chemist" } });
    fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: "9.49" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "More…" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Subscription" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(rows()[2]).toHaveTextContent("Boots chemist");
    expect(rows()[2]).toHaveTextContent("Subscription");
    expect(rows()[2]).toHaveTextContent("£9.49");
    fireEvent.click(within(rows()[0]).getByRole("button", { name: /Tesco/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Check this one" })).getByRole("button", { name: "Remove" }));
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Check 2 expenses" })).toBeInTheDocument();
  });

  it("moves every entry to another day with Date for all", async () => {
    render(<VoiceEntry {...home} />);
    await readText();
    fireEvent.click(screen.getByRole("button", { name: /^Date for all/ }));
    const sheet = screen.getByRole("dialog", { name: "Date for all" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Today" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    await save(/^Save 3 expenses/);
    expect(actions.saveVoiceEntriesAction).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Tesco", date: TODAY }),
      expect.objectContaining({ name: "Uber home", date: TODAY }),
      expect.objectContaining({ name: "Boots", date: TODAY }),
    ]);
  });

  it("saving lands on Expenses with the saved toast's words, keeping the rows for Undo (B1s)", async () => {
    render(<VoiceEntry {...home} />);
    await readText();
    await save(/^Save 3 expenses/);
    expect(actions.saveVoiceEntriesAction).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Tesco", amount: 3420, place: "home" }),
      expect.objectContaining({ name: "Uber home" }),
      expect.objectContaining({ name: "Boots" }),
    ]);
    expect(router.push).toHaveBeenCalledWith("/expenses?saved=3&total=5739&on=2026-12-12");
    expect(JSON.parse(window.sessionStorage.getItem("voice-last")!)).toMatchObject({ ids: ["t1", "t2", "t3"] });
  });

  it("when this browser can't keep the new rows, it drops the last batch's too, so Undo can't remove those", async () => {
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["old1", "old2"], text: "", rows: [] }));
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<VoiceEntry {...home} />);
    await readText();
    await save(/^Save 3 expenses/);
    setItem.mockRestore();
    expect(window.sessionStorage.getItem("voice-last")).toBeNull();
    expect(router.push).toHaveBeenCalledWith("/expenses?saved=3&total=5739&on=2026-12-12");
  });

  it("a failed save names the entry", async () => {
    actions.saveVoiceEntriesAction.mockResolvedValue({ error: "Choose a category.", index: 2, saved: 2 });
    render(<VoiceEntry {...home} />);
    await readText();
    await save(/^Save 3 expenses/);
    expect(screen.getByRole("alert")).toHaveTextContent("Boots: Choose a category. 2 saved before this one.");
  });

  it("after a save that stopped partway, only what isn't saved can be saved again", async () => {
    actions.saveVoiceEntriesAction.mockResolvedValue({ error: "Choose a category.", index: 2, saved: 2 });
    render(<VoiceEntry {...home} />);
    await readText();
    await save(/^Save 3 expenses/);
    expect(rows()).toHaveLength(1);
    await screen.findByRole("button", { name: /^Save 1 expense/ });
    actions.saveVoiceEntriesAction.mockResolvedValue({ ids: ["t3"], tripId: null });
    await save(/^Save 1 expense/);
    expect(actions.saveVoiceEntriesAction.mock.lastCall![0]).toEqual([expect.objectContaining({ name: "Boots" })]);
  });

  it("Back from checking goes to what you said, to change it", async () => {
    render(<VoiceEntry {...home} />);
    await readText("Tesco 34.20");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("What you spent")).toHaveValue("Tesco 34.20");
  });
});

describe("VoiceEntry: check the entries on a trip (CT13, CT14)", () => {
  beforeEach(() => {
    actions.readVoiceAction.mockResolvedValue({ entries: [potato, squid, caseRow, spotify] });
    actions.saveVoiceEntriesAction.mockResolvedValue({ ids: ["t1", "t2", "t3", "t4"], tripId: TAIWAN.id });
  });

  it("tags NT$ rows with the amount (never switchable), £ rows Trip or At home (switchable), pounds first", async () => {
    render(<VoiceEntry {...onTrip} />);
    await readText("Yesterday at the night market. Sweet potato 35 Taiwanese dollars");
    expect(screen.getByText("Yesterday · during your Taiwan trip")).toBeInTheDocument();
    const [p, s, c, sp] = rows();
    expect(p).toHaveTextContent("£0.86");
    expect(within(p).getByText("NT$35")).toBeInTheDocument();
    expect(within(p).queryByRole("button", { name: /Move to/ })).toBeNull();
    expect(s).toHaveTextContent("Squid?");
    expect(c).toHaveTextContent("Shopping · card");
    const tripTag = within(c).getByRole("button", { name: /Move it to At home/ });
    expect(sp).toHaveTextContent("Subscription · card · a bill at home");
    expect(within(sp).getByRole("button", { name: /Move it to the trip/ })).toHaveTextContent("At home");
    expect(screen.getByText("3 to your Taiwan trip")).toBeInTheDocument();
    expect(screen.getByText("1 stays in your budget")).toBeInTheDocument();
    expect(screen.getByText("NT$135 cash = £3.31 · £119.19 cash left after")).toBeInTheDocument();
    fireEvent.click(tripTag);
    expect(screen.getByText("2 stays in your budget")).toBeInTheDocument();
    expect(screen.getByText("NT$ is spent abroad, so it always goes to the trip.")).toBeInTheDocument();
  });

  it("says how much cash is left when a row needs more than that, not that none was taken out", async () => {
    const low = { ...pot, leftLocal: 10000, leftHome: 245 };
    render(<VoiceEntry {...onTrip} cashSources={{ TWD: [low] }} />);
    await readText("Yesterday at the night market. Sweet potato 35 Taiwanese dollars");
    const [p, s] = rows();
    expect(p).toHaveTextContent("£0.86");
    expect(s).toHaveTextContent("Only NT$65 cash left");
    expect(s).not.toHaveTextContent("No TWD cash");
  });

  it("the fix sheet has Cash you paid on the left and the pounds on the right (CT14)", async () => {
    render(<VoiceEntry {...onTrip} />);
    await readText();
    fireEvent.click(within(rows()[1]).getByRole("button", { name: /Squid/ }));
    const sheet = screen.getByRole("dialog", { name: "Check this one" });
    expect(within(sheet).getByLabelText("Cash you paid")).toHaveValue("100");
    expect(sheet).toHaveTextContent("£2.45");
    fireEvent.change(within(sheet).getByLabelText("Cash you paid"), { target: { value: "120" } });
    expect(sheet).toHaveTextContent("£2.94");
  });

  it("Date for all onto the trip's days tags the £ rows Trip again, and off them At home", async () => {
    actions.readVoiceAction.mockResolvedValue({ entries: [{ ...caseRow, date: "2026-12-01" }] });
    render(<VoiceEntry {...onTrip} />);
    await readText("Phone case 12.99 on the 1st");
    expect(within(rows()[0]).queryByRole("button", { name: /Move it to/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Date for all/ }));
    const sheet = screen.getByRole("dialog", { name: "Date for all" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Yesterday" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(within(rows()[0]).getByRole("button", { name: /Move it to At home/ })).toBeInTheDocument();
    await save(/^Save 1 expense/);
    expect(actions.saveVoiceEntriesAction).toHaveBeenCalledWith([expect.objectContaining({ name: "Phone case", date: YESTERDAY, place: "trip" })]);
  });

  it("saving lands on the trip's Expenses tab with where each one went (H3-11s)", async () => {
    render(<VoiceEntry {...onTrip} />);
    await readText();
    await save(/^Save 4 expenses/);
    expect(actions.saveVoiceEntriesAction).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Sweet potato", place: "trip" }),
      expect.objectContaining({ name: "Squid", place: "trip" }),
      expect.objectContaining({ name: "Phone case", place: "trip" }),
      expect.objectContaining({ name: "Spotify", place: "home" }),
    ]);
    expect(router.push).toHaveBeenCalledWith(`/expenses/trips/${TAIWAN.id}?view=expenses&saved=4&total=2829&on=2026-12-12&toTrip=3&toBudget=1`);
  });
});

describe("VoiceEntry: back from Undo", () => {
  const kept = (ids: string[]) =>
    window.sessionStorage.setItem(
      "voice-last",
      JSON.stringify({ ids, text: "Tesco 34.20", rows: [{ ...tesco, key: 0, included: true, place: "home" }], undo: true }),
    );

  it("opens on the check screen with the rows it saved", () => {
    window.sessionStorage.setItem("voice-last", JSON.stringify({ ids: ["t1"], text: "Tesco 34.20", rows: [{ ...tesco, key: 0, included: true, place: "home" }] }));
    window.history.replaceState(null, "", "/expenses/voice?again=1");
    render(<VoiceEntry {...home} />);
    expect(screen.getByRole("heading", { name: "Check 1 expense" })).toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });

  it("removes the saved expenses here, then the rows are ready to check again", async () => {
    kept(["t1", "t2"]);
    window.history.replaceState(null, "", "/expenses/voice?again=1");
    await act(async () => {
      render(<VoiceEntry {...home} />);
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["t1"], ["t2"]]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: /^Save/ })).toBeEnabled();
    expect(JSON.parse(window.sessionStorage.getItem("voice-last")!)).toMatchObject({ ids: [] });
    window.history.replaceState(null, "", "/");
  });

  it("a delete that fails shows a red error on the check screen with Try again, not a toast (R131), and Save waits", async () => {
    actions.removeExpenseAction.mockResolvedValueOnce({}).mockResolvedValueOnce({ error: "Couldn't delete the expense. Check your connection." });
    kept(["t1", "t2", "t3"]);
    window.history.replaceState(null, "", "/expenses/voice?again=1");
    await act(async () => {
      render(<VoiceEntry {...home} />);
    });
    expect(screen.queryByRole("status")).toBeNull();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Couldn't delete the expense. Check your connection.");
    expect(alert).toHaveTextContent("1 of 3 removed.");
    expect(screen.getByRole("button", { name: /^Save/ })).toBeDisabled();

    actions.removeExpenseAction.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["t2"], ["t3"]]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: /^Save/ })).toBeEnabled();
    window.history.replaceState(null, "", "/");
  });

  it("a delete that can't reach the server shows the same red error with Try again, and Save doesn't stay off", async () => {
    actions.removeExpenseAction.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("Failed to fetch"));
    kept(["t1", "t2"]);
    window.history.replaceState(null, "", "/expenses/voice?again=1");
    await act(async () => {
      render(<VoiceEntry {...home} />);
    });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/couldn't delete this expense/i);
    expect(alert).toHaveTextContent("1 of 2 removed.");

    actions.removeExpenseAction.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(actions.removeExpenseAction.mock.calls).toEqual([["t2"]]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: /^Save/ })).toBeEnabled();
    window.history.replaceState(null, "", "/");
  });

  it("counts one already deleted elsewhere as removed", async () => {
    actions.removeExpenseAction.mockResolvedValueOnce({ error: "gone", gone: true }).mockResolvedValueOnce({});
    kept(["t1", "t2"]);
    window.history.replaceState(null, "", "/expenses/voice?again=1");
    await act(async () => {
      render(<VoiceEntry {...home} />);
    });
    expect(screen.queryByRole("alert")).toBeNull();
    window.history.replaceState(null, "", "/");
  });
});
