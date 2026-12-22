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
import { TripMenu } from "./TripEditor";
import { TripForm } from "./TripForm";
import { TripPrompt } from "./TripPrompt";
import { TripExpensesTab } from "./TripExpensesTab";
import { TripSummaryTab } from "./TripSummaryTab";

const TODAY = "2026-12-03";
const TAIWAN = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Taiwan", place: "Taipei", startDate: "2026-12-01", endDate: "2026-12-15", flag: null, budgetPence: null, fundId: null, leftoverHandledAt: null };
const KYOTO = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Kyoto", place: "Kyoto", startDate: "2027-03-01", endDate: "2027-03-05", flag: null, budgetPence: null, fundId: null, leftoverHandledAt: null };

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

describe("TripMenu (board J20)", () => {
  it("offers edit, set a budget, an expense from before the trip, and delete, from one ⋯ button", () => {
    render(<TripMenu trip={TAIWAN} />);
    fireEvent.click(screen.getByRole("button", { name: "Trip options" }));
    const sheet = screen.getByRole("dialog", { name: "Taiwan" });
    expect(within(sheet).getByRole("button", { name: "Edit name and dates" })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Set a budget" })).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: "Add an expense from before the trip" })).toHaveAttribute(
      "href",
      `/expenses/new?trip=${TAIWAN.id}&date=2026-11-30&returnTo=%2Fexpenses%2Ftrips%2F${TAIWAN.id}`,
    );
    // Take out cash belongs to trips that have their own money.
    expect(within(sheet).queryByRole("link", { name: "Take out cash" })).not.toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Delete trip" })).toBeInTheDocument();
  });

  it("Set a budget opens the trip form with the budget switched on", () => {
    render(<TripMenu trip={TAIWAN} />);
    fireEvent.click(screen.getByRole("button", { name: "Trip options" }));
    fireEvent.click(screen.getByRole("button", { name: "Set a budget" }));
    expect(screen.getByRole("switch", { name: /Set a budget/ })).toBeChecked();
  });

  it("a trip with its own money offers Take out cash, and no Set a budget once it has one", () => {
    render(<TripMenu trip={{ ...TAIWAN, budgetPence: 200000, fundId: "f" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Trip options" }));
    const sheet = screen.getByRole("dialog", { name: "Taiwan" });
    expect(within(sheet).getByRole("link", { name: "Take out cash" })).toHaveAttribute("href", "/expenses/cash/new");
    expect(within(sheet).queryByRole("button", { name: "Set a budget" })).not.toBeInTheDocument();
  });

  it("the delete confirmation says expenses taken out of the trip stay out of trips until reset", () => {
    render(<TripMenu trip={TAIWAN} />);
    fireEvent.click(screen.getByRole("button", { name: "Trip options" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete trip" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Expenses you took out of it stay out of trips until you reset them");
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
    fireEvent.click(screen.getByRole("radio", { name: "Cash" }));
    const list = screen.getByRole("region", { name: "Expenses" });
    expect(within(list).getAllByRole("link").map((a) => a.textContent)).toEqual([expect.stringContaining("Night market")]);
    fireEvent.click(screen.getByRole("radio", { name: "Card" }));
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

  it("with no expenses, says where they'll come from and offers to add one (board J13)", () => {
    view([]);
    expect(screen.getByRole("heading", { name: "No expenses yet" })).toBeInTheDocument();
    expect(screen.getByText("Expenses dated 1–15 Dec appear here. Paid for flights already? Add it to this trip.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add an expense" })).toHaveAttribute(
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

describe("TripForm", () => {
  it("checks the dates before saving and sends the typed values", async () => {
    const save = vi.fn(async () => undefined);
    render(<TripForm initial={{ name: "", place: "Taipei", startDate: "2026-12-01", endDate: "2026-12-14" }} save={save} submitLabel="Create trip" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Taiwan" } });
    fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "2026-11-30" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create trip" }));
    });
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Ends")).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "2026-12-15" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create trip" }));
    });
    expect(save).toHaveBeenCalledWith({ name: "Taiwan", place: "Taipei", startDate: "2026-12-01", endDate: "2026-12-15", flag: "🇹🇼", budgetPence: null });
  });

  it("shows a refusal from the server (an overlap) on the dates", async () => {
    const save = vi.fn(async () => ({ error: "These dates overlap your trip “Taiwan” (1–15 Dec 2026). Trips can't overlap.", field: "startDate" as const }));
    render(<TripForm initial={{ name: "Japan", place: "", startDate: "2026-12-10", endDate: "2026-12-14" }} save={save} submitLabel="Create trip" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create trip" }));
    });
    expect(screen.getByLabelText("Starts")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/overlap your trip “Taiwan”/)).toBeInTheDocument();
  });
});

describe("TripForm planning (step 5)", () => {
  const blank = { name: "", place: "", startDate: "2027-04-04", endDate: "2027-04-18" };

  it("picks the flag from the name, and lets you choose another or none", () => {
    render(<TripForm initial={blank} save={vi.fn()} submitLabel="Create trip" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Japan" } });
    fireEvent.click(screen.getByRole("button", { name: "Flag 🇯🇵. Choose another" }));
    const sheet = screen.getByRole("dialog", { name: "Choose a flag" });
    fireEvent.change(within(sheet).getByLabelText("Search countries"), { target: { value: "port" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "🇵🇹 Portugal" }));
    expect(screen.getByRole("button", { name: "Flag 🇵🇹. Choose another" })).toBeInTheDocument();
  });

  it("with a budget: known costs first, then spending money and a day figure", async () => {
    const save = vi.fn(async () => undefined);
    render(<TripForm initial={{ ...blank, name: "Japan" }} save={save} submitLabel="Create trip" allowCosts />);
    fireEvent.click(screen.getByRole("switch", { name: /Set a budget/ }));
    fireEvent.change(screen.getByLabelText("Trip budget, all in"), { target: { value: "2000" } });
    fireEvent.click(screen.getByRole("button", { name: "Add a cost" }));
    const sheet = screen.getByRole("dialog", { name: "Add a cost" });
    fireEvent.change(within(sheet).getByLabelText("What is it?"), { target: { value: "Flights" } });
    fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: "600" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Add cost" }));
    const costs = screen.getByRole("list", { name: "Known costs" });
    expect(within(costs).getByText("Flights")).toBeInTheDocument();
    expect(within(costs).getByText("Estimate")).toBeInTheDocument();
    expect(screen.queryByText("Known costs total")).toBeNull(); // one cost: it is the total
    expect(screen.getByText("£1,400.00")).toBeInTheDocument();
    expect(screen.getByText("£93.33 a day")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create trip" }));
    });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Japan", flag: "🇯🇵", budgetPence: 200000, costs: [{ name: "Flights", plannedPence: 60000, paidPence: null, booked: false }] }),
    );
  });

  it("shows the known costs total from two costs", () => {
    render(<TripForm initial={{ ...blank, name: "Japan" }} save={vi.fn()} submitLabel="Create trip" allowCosts />);
    fireEvent.click(screen.getByRole("switch", { name: /Set a budget/ }));
    for (const [name, amount] of [["Flights", "600"], ["Hotel", "300"]]) {
      fireEvent.click(screen.getByRole("button", { name: "Add a cost" }));
      const sheet = screen.getByRole("dialog", { name: "Add a cost" });
      fireEvent.change(within(sheet).getByLabelText("What is it?"), { target: { value: name } });
      fireEvent.change(within(sheet).getByLabelText("Amount"), { target: { value: amount } });
      fireEvent.click(within(sheet).getByRole("button", { name: "Add cost" }));
    }
    expect(screen.getByText("Known costs total")).toBeInTheDocument();
    expect(screen.getByText("£900.00")).toBeInTheDocument();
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
    expect(screen.getByRole("button", { name: "Paid with Card" })).toBeInTheDocument();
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

describe("TripSummaryTab (boards J08, J11, J16)", () => {
  const RUNNING = { ...TAIWAN, startDate: "2026-12-04", endDate: "2027-01-15" };
  const txns = [
    txn("t1", "Gym day pass", 2317, "2026-12-13"),
    txn("t2", "Hotel", 17699, "2026-12-08"),
    txn("t3", "Night market", 11224, "2026-12-05", { paidWith: "cash", cash: { currency: "TWD", amount: 450000 } }),
  ];
  const show = (props: Partial<Parameters<typeof TripSummaryTab>[0]> = {}) =>
    render(<TripSummaryTab trip={RUNNING} txns={txns} today="2026-12-13" othersAveragePence={9200} cashLeft={[{ currency: "TWD", leftLocal: 41500 }]} plan={null} stops={null} {...props} />);

  it("while away: spent so far, a day and today, against your other trips, with Set a budget", () => {
    show();
    const spent = screen.getByRole("region", { name: "Spent so far" });
    expect(spent).toHaveTextContent("£312.40");
    expect(spent).toHaveTextContent("£31.24 a day · today £23.17");
    expect(spent).toHaveTextContent("Your other trips: £92 a day");
    expect(within(spent).getByRole("button", { name: "Set a budget" })).toBeInTheDocument();
  });

  it("each day, with the average a day", () => {
    show();
    const chart = screen.getByRole("region", { name: "Each day" });
    expect(chart).toHaveTextContent("£31.24 a day on average");
    expect(within(chart).getByRole("img", { name: /Each day/ })).toBeInTheDocument();
  });

  it("how you paid: card and cash shares, amounts, and the cash left, which opens Cash", () => {
    show();
    const paid = screen.getByRole("region", { name: "How you paid" });
    expect(paid).toHaveTextContent("Card 64% · Cash 36%");
    expect(paid).toHaveTextContent("Card £200.16");
    expect(paid).toHaveTextContent("Cash £112.24");
    expect(within(paid).getByRole("link", { name: "NT$415 left" })).toHaveAttribute("href", "/expenses/cash");
  });

  it("says nothing about cash on an all-card trip", () => {
    show({ txns: [txn("t1", "Hotel", 60000, "2026-12-10")], cashLeft: [] });
    expect(screen.getByRole("region", { name: "How you paid" })).toHaveTextContent("All by card");
    expect(screen.getByRole("region", { name: "How you paid" })).not.toHaveTextContent("Cash");
    expect(screen.queryByRole("link", { name: /left/ })).not.toBeInTheDocument();
  });

  it("once finished: what you spent, a day, and how that compares", () => {
    show({ today: "2027-02-01", txns: [txn("t1", "All of it", 235180, "2026-12-31")] });
    const spent = screen.getByRole("region", { name: "You spent" });
    expect(spent).toHaveTextContent("£2,351.80");
    expect(spent).toHaveTextContent("£54.69 a day");
    expect(spent).toHaveTextContent("£37 a day less");
    expect(screen.getByText("Biggest day: Thu 31 Dec, £2,351.80")).toBeInTheDocument();
  });

  it("before it starts, with no budget: nothing spent yet, and an offer to save for it (board J08)", () => {
    show({ trip: { ...KYOTO }, txns: [], today: "2026-12-13" });
    expect(screen.getByRole("heading", { name: "Nothing spent yet" })).toBeInTheDocument();
    expect(screen.getByText("Expenses from 1 Mar are added here. Anything you pay before, like flights, you can add to the trip yourself.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Want to save for it?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set a budget" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "How you paid" })).not.toBeInTheDocument();
  });

  it("with a budget, shows its plan in place of the spent card", () => {
    show({ trip: { ...RUNNING, budgetPence: 200000 }, plan: <p>Plan card</p> });
    expect(screen.getByText("Plan card")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Spent so far" })).not.toBeInTheDocument();
  });
});
