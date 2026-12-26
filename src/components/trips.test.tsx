import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TripTxn } from "@/lib/data/trips";
import { newExpenseValues } from "@/lib/validation/expense";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("@/app/(app)/expenses/trips/actions", () => ({ createTripAction: vi.fn(), updateTripAction: vi.fn(), deleteTripAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/actions", () => ({ undoDeleteExpenseAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const AWAY_KEY = "trip-prompt:away:" + "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

import { ExpenseForm } from "./ExpenseForm";
import { TripPrompt } from "./TripPrompt";
import { TripExpensesTab } from "./TripExpensesTab";

const TODAY = "2026-12-03";
const TAIWAN = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", place: "Taipei", startDate: "2026-12-01", endDate: "2026-12-15", flag: null, budgetPence: null, fundId: null, leftoverHandledAt: null, budgetSetOn: null };
const KYOTO = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Kyoto", place: "Kyoto", startDate: "2027-03-01", endDate: "2027-03-05", flag: null, budgetPence: null, fundId: null, leftoverHandledAt: null, budgetSetOn: null };

function txn(id: string, name: string, amountPence: number, date: string, extra: Partial<TripTxn> = {}): TripTxn {
  return {
    id, name, amountPence, date, categoryId: "food", categoryName: "Food", categoryKind: "need",
    fundId: null, fundName: null, automatic: false, paidWith: "card", cash: null, tripOverride: false, source: { kind: "budget" }, ...extra,
  };
}

beforeEach(() => {
  router.push.mockReset();
  router.refresh.mockReset();
  window.localStorage.clear();
});

describe("TripPrompt", () => {
  const endTrip = vi.fn<(id: string) => Promise<{ error?: string }>>(async () => ({}));
  beforeEach(() => endTrip.mockClear());

  it("asks 'Are you travelling? Start a trip?' when the device zone differs from the home zone, linking to a pre-filled new trip", () => {
    render(<TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart={null} endTrip={endTrip} />);
    const card = screen.getByRole("region", { name: "Are you travelling?" });
    expect(card).toHaveTextContent("Start a trip?");
    expect(within(card).getByRole("link", { name: "Start a trip" })).toHaveAttribute(
      "href",
      "/expenses/trips/new?place=Taipei&start=2026-12-03&end=2026-12-16",
    );
  });

  it("asks nothing when the device zone equals the home zone", () => {
    render(<TripPrompt deviceZone="Europe/London" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart={null} endTrip={endTrip} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("once dismissed, stays dismissed for that zone on this device", () => {
    const { unmount } = render(
      <TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart={null} endTrip={endTrip} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    unmount();
    render(<TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart={null} endTrip={endTrip} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("still works when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart={null} endTrip={endTrip} />);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it("tapping Start a trip doesn't dismiss the prompt for good", () => {
    const { unmount } = render(
      <TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart={null} endTrip={endTrip} />,
    );
    fireEvent.click(screen.getByRole("link", { name: "Start a trip" }));
    unmount();
    render(<TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart={null} endTrip={endTrip} />);
    expect(screen.getByRole("region", { name: "Are you travelling?" })).toBeInTheDocument();
  });

  it("suggests an end the day before the next trip when two weeks would overlap it", () => {
    render(<TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={null} nextTripStart="2026-12-08" endTrip={endTrip} />);
    expect(screen.getByRole("link", { name: "Start a trip" })).toHaveAttribute(
      "href",
      "/expenses/trips/new?place=Taipei&start=2026-12-03&end=2026-12-07",
    );
  });

  it("a trip in the home zone, never away on this device: no 'Back home?'", () => {
    render(
      <TripPrompt
        deviceZone="Europe/London"
        homeZone="Europe/London"
        today={TODAY}
        currentTrip={{ id: TAIWAN.id, name: "Taiwan", end: TAIWAN.endDate }}
        nextTripStart={null}
        endTrip={endTrip}
      />,
    );
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("away during a trip, then home: asks 'Back home?'", () => {
    const trip = { id: TAIWAN.id, name: "Taiwan", end: TAIWAN.endDate };
    const { unmount } = render(
      <TripPrompt deviceZone="Asia/Taipei" homeZone="Europe/London" today={TODAY} currentTrip={trip} nextTripStart={null} endTrip={endTrip} />,
    );
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(window.localStorage.getItem(AWAY_KEY)).not.toBeNull();
    unmount();
    render(<TripPrompt deviceZone="Europe/London" homeZone="Europe/London" today={TODAY} currentTrip={trip} nextTripStart={null} endTrip={endTrip} />);
    expect(screen.getByRole("region", { name: "Back home?" })).toBeInTheDocument();
  });

  it("back home during a trip, asks to end it and ends it today", async () => {
    window.localStorage.setItem(AWAY_KEY, "1");
    render(
      <TripPrompt
        deviceZone="Europe/London"
        homeZone="Europe/London"
        today={TODAY}
        currentTrip={{ id: TAIWAN.id, name: "Taiwan", end: TAIWAN.endDate }}
        nextTripStart={null}
        endTrip={endTrip}
      />,
    );
    const card = screen.getByRole("region", { name: "Back home?" });
    expect(card).toHaveTextContent("End your trip “Taiwan” today?");
    await act(async () => {
      fireEvent.click(within(card).getByRole("button", { name: "End trip" }));
    });
    expect(endTrip).toHaveBeenCalledWith(TAIWAN.id);
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});

describe("TripExpensesTab (board TripExpenses)", () => {
  const reset = vi.fn(async () => ({}));
  const txns = [
    txn("t2", "Hotel", 60000, "2026-12-10", { categoryId: "travel", categoryName: "Travel", fundId: "f", fundName: "Holiday" }),
    txn("t1", "Night market", 1250, "2026-12-03", { paidWith: "cash", cash: { currency: "TWD", amount: 50000 } }),
    txn("t0", "Flights", 90000, "2026-11-28", { categoryId: "travel", categoryName: "Travel", tripOverride: true }),
  ];
  const removed = [txn("r1", "Tesco Express", 400, "2026-12-04", { tripOverride: true })];
  const categories = [{ id: "food", name: "Food", kind: "want" as const, colour: null, icon: null }, { id: "travel", name: "Travel", kind: "need" as const, colour: null, icon: null }];
  const view = (list = txns) =>
    render(<TripExpensesTab trip={TAIWAN} txns={list} removed={removed} categories={categories} today={TODAY} resetToAutomatic={reset} />);

  beforeEach(() => reset.mockClear());

  it("shows where it went: the total, fund-paid included, and each category", () => {
    view();
    const where = screen.getByRole("region", { name: "Where it went" });
    expect(where).toHaveTextContent("£1,512.50");
    // H3-11: the ring's centre says This trip and how many categories.
    expect(where).toHaveTextContent("This trip");
    expect(where).toHaveTextContent("2 categories");
    const cats = within(where).getByRole("list", { name: "Categories" });
    expect(within(cats).getAllByRole("listitem").map((li) => li.textContent)).toEqual([expect.stringMatching(/^Travel.*£1,500\.00.*99%/), expect.stringMatching(/^Food.*£12\.50.*1%/)]);
  });

  it("lists the expenses by day, each opening its edit form and coming back to the trip", () => {
    view();
    const list = screen.getByRole("region", { name: "Expenses" });
    expect(within(list).getByRole("link", { name: /Hotel/ })).toHaveAttribute("href", `/expenses/t2?returnTo=%2Fexpenses%2Ftrips%2F${TAIWAN.id}`);
    expect(within(list).getByRole("heading", { name: "Thu 10 Dec" })).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: /Night market/ })).toHaveTextContent("Cash NT$500");
  });

  it("filters to card or cash", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Cash" }));
    const list = screen.getByRole("region", { name: "Expenses" });
    expect(within(list).getAllByRole("link").map((a) => a.textContent)).toEqual([expect.stringContaining("Night market")]);
    fireEvent.click(screen.getByRole("button", { name: "Card" }));
    expect(within(list).queryByRole("link", { name: /Night market/ })).not.toBeInTheDocument();
  });

  it("lists expenses taken out, each with Add back", async () => {
    view();
    const section = screen.getByRole("region", { name: "Taken out of this trip" });
    await act(async () => {
      fireEvent.click(within(section).getByRole("button", { name: "Add back Tesco Express" }));
    });
    expect(reset).toHaveBeenCalledWith("r1");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("shows an error when adding back fails", async () => {
    reset.mockResolvedValueOnce({ error: "We couldn't change this expense's trip." } as never);
    view();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add back Tesco Express" }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't change this expense's trip.");
  });

  it("with no expenses, says where they'll come from and offers to add one (H2-4)", () => {
    view([]);
    expect(screen.getByRole("heading", { name: "No expenses yet" })).toBeInTheDocument();
    expect(screen.getByText("Expenses dated 1–15 Dec appear here. Paid for flights already? Add it to this trip.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add expense" })).toHaveAttribute(
      "href",
      `/expenses/new?trip=${TAIWAN.id}&date=2026-12-01&returnTo=%2Fexpenses%2Ftrips%2F${TAIWAN.id}`,
    );
  });
});

describe("TripList (step 5)", () => {
  it("shows the flag, the day of a trip running now, how soon one starts, and what was spent", async () => {
    const { TripList } = await import("./TripList");
    const now = { ...TAIWAN, flag: "🇹🇼", startDate: "2026-12-01", endDate: "2027-01-12" };
    render(<TripList trips={[now, KYOTO]} today="2026-12-10" label="Trips" spent={{ [now.id]: 31240 }} />);
    const rows = within(screen.getByRole("list", { name: "Trips" })).getAllByRole("listitem");
    expect(within(rows[0]).getByText("🇹🇼")).toBeInTheDocument();
    expect(within(rows[0]).getByText(/Day 10 of 43/)).toBeInTheDocument();
    expect(within(rows[0]).getByText(/£312.40 spent/)).toBeInTheDocument();
    // Kyoto has no flag set: it is picked from the name.
    expect(within(rows[1]).getByText("🇯🇵")).toBeInTheDocument();
    expect(within(rows[1]).getByText("In 81 days")).toBeInTheDocument();
  });
});

describe("ExpenseForm Trip row (CT2, CT2j)", () => {
  const categories = [{ id: "11111111-1111-4111-8111-111111111111", name: "Food", kind: "need" as const }];
  const save = vi.fn(async () => undefined);
  beforeEach(() => save.mockClear());
  const FUND = { id: "ffffffff-ffff-4fff-8fff-ffffffffffff", name: "Taiwan trip" };

  type TripArg = Omit<typeof TAIWAN, "flag" | "fundId"> & { flag: string | null; fundId: string | null };
  function renderForm(trips: TripArg[], extra: { date?: string; trip?: string; funds?: (typeof FUND)[] } = {}) {
    const initial = { ...newExpenseValues({ category: categories[0].id, date: extra.date ?? "2026-12-03" }, categories, TODAY), ...(extra.trip ? { trip: extra.trip } : {}) };
    return render(<ExpenseForm categories={categories} funds={extra.funds ?? []} trips={trips} today={TODAY} initial={initial} returnTo="/expenses" save={save} />);
  }
  const fillAndSave = async () => {
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Taxi" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
  };
  function pickTrip(name: RegExp) {
    fireEvent.click(screen.getByRole("button", { name: /^Trip / }));
    const sheet = screen.getByRole("dialog", { name: "Trip" });
    fireEvent.click(within(sheet).getByRole("radio", { name }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
  }

  it("on a trip's dates shows the trip with its flag, says why, and shows Paid with (CT2)", () => {
    renderForm([{ ...TAIWAN, flag: "🇹🇼" }]);
    expect(screen.getByRole("button", { name: "Trip 🇹🇼 Taiwan" })).toBeInTheDocument();
    expect(screen.getByText("In your Taiwan trip because of its date. Tap to leave it out if it was spent at home.")).toBeInTheDocument();
    expect(within(screen.getByRole("radiogroup", { name: "Paid with" })).getByRole("radio", { name: "Card" })).toHaveAttribute("aria-checked", "true");
  });

  it("on a trip's dates, a new expense is paid from the trip's money unless changed", async () => {
    renderForm([{ ...TAIWAN, fundId: FUND.id }], { funds: [FUND] });
    expect(screen.getByRole("button", { name: "Paid from Taiwan trip" })).toBeInTheDocument();
    await fillAndSave();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ fundId: FUND.id }));
  });

  it("offers Automatic (naming the trip the date falls in), each trip and Not in a trip", () => {
    renderForm([TAIWAN, KYOTO]);
    fireEvent.click(screen.getByRole("button", { name: /^Trip / }));
    const sheet = screen.getByRole("dialog", { name: "Trip" });
    expect(within(sheet).getAllByRole("radio").map((o) => o.textContent?.split(/\d/)[0].trim())).toEqual(["Automatic (Taiwan)", "Taiwan", "Kyoto", "Not in a trip"]);
    expect(within(sheet).getByRole("radio", { name: "Automatic (Taiwan)" })).toHaveAttribute("aria-checked", "true");
  });

  it("saves the chosen trip with the expense", async () => {
    renderForm([TAIWAN, KYOTO]);
    pickTrip(/^Kyoto/);
    await fillAndSave();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ trip: KYOTO.id }));
  });

  it("a trip picked before it starts is paid from its pot, and says so (CT2j)", async () => {
    renderForm([{ ...KYOTO, flag: "🇯🇵", fundId: FUND.id }], { date: TODAY, trip: KYOTO.id, funds: [FUND] });
    expect(screen.getByRole("button", { name: "Trip 🇯🇵 Kyoto" })).toBeInTheDocument();
    expect(screen.getByText("Comes out of the Kyoto pot. Good for flights or a hotel paid before you go.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Paid from Taiwan trip" })).toBeInTheDocument();
    await fillAndSave();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ trip: KYOTO.id, fundId: FUND.id }));
  });

  it("starts from the stored choice when editing", () => {
    renderForm([TAIWAN], { trip: "none" });
    expect(screen.getByRole("button", { name: "Trip Not in a trip" })).toBeInTheDocument();
  });

  it("off a trip's dates there is no Trip row; still sends Automatic", async () => {
    renderForm([TAIWAN], { date: "2026-11-20" });
    expect(screen.queryByRole("button", { name: /^Trip / })).toBeNull();
    await fillAndSave();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ trip: "auto" }));
  });

  it("has no Trip row without trips, and sends no trip choice", async () => {
    renderForm([]);
    expect(screen.queryByRole("button", { name: /^Trip / })).toBeNull();
    await fillAndSave();
    expect(save).toHaveBeenCalledWith(expect.not.objectContaining({ trip: expect.anything() }));
  });
});

