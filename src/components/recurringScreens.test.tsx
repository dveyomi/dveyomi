import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DueItem, Frequency } from "@/lib/calc";
import type { DetectionSuggestion, RecurringItem, UpcomingView } from "@/lib/data/recurring";

const actions = vi.hoisted(() => ({
  acceptDetectionAction: vi.fn(),
  dismissDetectionAction: vi.fn(),
  undoMakeRecurringAction: vi.fn(),
  undoDismissDetectionAction: vi.fn(),
  saveRuleAction: vi.fn(),
  deleteRuleAction: vi.fn(),
  createRuleAction: vi.fn(),
  pauseAction: vi.fn(),
  resumeAction: vi.fn(),
}));
vi.mock("@/app/(app)/expenses/recurring/actions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { ComingUp } from "./ComingUp";
import { NewRecurringPayment } from "./NewRecurringPayment";
import { RecurringPayment } from "./RecurringPayment";
import { RecurringScreen } from "./RecurringScreen";
import { RecurringSuggestions } from "./RecurringSuggestions";

const TODAY = "2026-12-13";
const PERIOD = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
const NEXT = { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" };
const cats = [
  { id: "housing", name: "Housing", kind: "need" as const, icon: "home", colour: null },
  { id: "subs", name: "Subscription", kind: "need" as const, icon: null, colour: null },
  { id: "fun", name: "Health and fitness", kind: "want" as const, icon: null, colour: null },
  { id: "shop", name: "Shopping", kind: "want" as const, icon: null, colour: null },
  { id: "eat", name: "Eating out & Socialising", kind: "want" as const, icon: null, colour: null },
];

function rule(name: string, pence: number, frequency: Frequency, anchor: string, over: Partial<RecurringItem> = {}): RecurringItem {
  return {
    id: name, name, categoryId: "subs", categoryName: "Subscription", categoryKind: "want", fundId: null, frequency,
    rule: { frequency, anchorDate: anchor, endDate: null, pausedUntil: null, skippedDates: [] },
    prices: [{ effectiveFrom: anchor, amountPence: pence }], currentPence: pence, nextPence: pence, nextDue: "2026-12-18",
    status: { kind: "active" }, debt: null, debtId: null, ...over,
  };
}
const RULES: RecurringItem[] = [
  rule("Rent", 95000, "monthly", "2026-01-01", { categoryId: "housing", categoryName: "Housing", categoryKind: "need" }),
  rule("Gym", 3500, "monthly", "2026-01-18", { categoryId: "fun" }),
  rule("Phone", 2500, "monthly", "2026-01-22", { categoryKind: "need" }),
  rule("Spotify", 1199, "monthly", "2026-01-15"),
  rule("Netflix", 1099, "monthly", "2026-01-20"),
  rule("Clearpay · Zara", 4000, "monthly", "2026-11-23", {
    categoryId: "shop",
    rule: { frequency: "monthly", anchorDate: "2026-10-23", endDate: "2027-01-23", pausedUntil: null, skippedDates: [] },
    status: { kind: "ends", on: "2027-01-23" },
    debt: { name: "Clearpay · Zara", leftPence: 8000 },
    debtId: "debt-1",
  }),
  rule("Amazon Prime", 9500, "annually", "2026-03-14", { categoryId: "shop" }),
  rule("Disney+", 799, "monthly", "2026-01-05", { status: { kind: "paused", until: "2027-02-05" } }),
];
const d = (name: string, date: string, pence: number): DueItem => ({ ruleId: name, name, categoryId: "subs", frequency: "monthly", date, pence });
const UP: UpcomingView = {
  period: PERIOD,
  nextPeriod: NEXT,
  due: [d("Spotify", "2026-12-15", 1199), d("Gym", "2026-12-18", 3500), d("Netflix", "2026-12-20", 1099), d("Phone", "2026-12-22", 2500), d("Clearpay · Zara", "2026-12-23", 4000)],
  next: [d("Rent", "2027-01-01", 95000), d("Spotify", "2027-01-15", 1199)],
  paid: [{ ruleId: "Rent", name: "Rent", categoryId: "housing", date: "2026-12-01", pence: 95000 }],
  hasRules: true,
};

beforeEach(() => {
  for (const fn of Object.values(actions)) fn.mockReset().mockResolvedValue({});
  for (const fn of Object.values(router)) fn.mockReset();
});

const show = (rules = RULES, up = UP, tab: "upcoming" | "all" = "upcoming") =>
  render(<RecurringScreen upcoming={up} rules={rules} today={TODAY} categories={cats} initialTab={tab} />);

describe("E1 · Upcoming", () => {
  it("has Back, the centred title and a brand + that opens the new-payment form", () => {
    show();
    expect(screen.getByRole("heading", { level: 1, name: "Recurring payments" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a recurring payment" })).toHaveAttribute("href", "/expenses/recurring/new");
    expect(screen.getByRole("radio", { name: "Upcoming" })).toHaveAttribute("aria-checked", "true");
  });

  it("says Left to pay and Paid for this budget, once", () => {
    show();
    expect(screen.getByText("This budget · 24 Nov – 23 Dec")).toBeInTheDocument();
    const terms = screen.getAllByRole("term").map((t) => t.textContent);
    expect(terms).toEqual(["Left to pay", "Paid"]);
    expect(screen.getAllByRole("definition").map((v) => v.textContent)).toEqual(["£122.98", "£950.00"]);
  });

  it("lists what's left by the budget's end, the next budget, then what's paid, each row opening its payment", () => {
    show();
    expect(screen.getByRole("heading", { name: "Left to pay · by 23 Dec" }).parentElement).toHaveTextContent("£122.98");
    expect(screen.getByRole("heading", { name: "Next budget · from 24 Dec" }).parentElement).toHaveTextContent("£961.99");
    const spotify = screen.getAllByRole("link", { name: /Spotify/ })[0];
    expect(spotify).toHaveAttribute("href", "/expenses/recurring/Spotify");
    expect(spotify).toHaveTextContent("Due Tue 15 Dec · every month");
    const clearpay = screen.getByRole("link", { name: /Clearpay/ });
    expect(clearpay).toHaveTextContent("Due Wed 23 Dec · 2 of 4 left");
    expect(clearpay).toHaveTextContent("Pays off a debt: £80 left");
    expect(screen.getByRole("heading", { name: "Paid" }).parentElement).toHaveTextContent("£950.00");
    expect(screen.getByRole("link", { name: /Rent.*Paid Tue 1 Dec ✓/ })).toHaveAttribute("href", "/expenses/recurring/Rent");
  });
});

describe("E2 · All", () => {
  it("groups by how often with each group's total, Paused last and faded, then a month and a year", () => {
    show(RULES, UP, "all");
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.parentElement!.textContent);
    expect(headings).toEqual(["Every month£1,032.98", "Paying off£40.00", "Every year£95.00", "Paused"]);
    expect(screen.getByRole("link", { name: /^Gym/ })).toHaveTextContent("18th · Wants");
    expect(screen.getByRole("link", { name: /^Rent/ })).toHaveTextContent("1st · Needs");
    expect(screen.getByRole("link", { name: /Clearpay/ })).toHaveTextContent("23rd · 2 of 4 left");
    expect(screen.getByRole("link", { name: /Amazon Prime/ })).toHaveTextContent("14 Mar · Wants");
    expect(screen.getByText("Disney+")).toHaveClass("text-muted");
    expect(screen.getByText("£1,072.98 a month · £95 a year")).toBeInTheDocument();
  });

  it("lists each group largest first, as the board does", () => {
    show(RULES.toSorted((a, b) => a.name.localeCompare(b.name)), UP, "all");
    const month = screen.getByRole("heading", { name: "Every month" }).parentElement!.nextElementSibling!;
    expect(within(month as HTMLElement).getAllByRole("link").map((l) => l.textContent?.split(/\d/)[0])).toEqual(["Rent", "Gym", "Phone", "Spotify", "Netflix"]);
  });

  it("switches tab in place and keeps the address", () => {
    const replace = vi.spyOn(window.history, "replaceState");
    show();
    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    expect(screen.getByRole("heading", { name: "Every month" })).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(null, "", "/expenses/recurring?tab=all");
  });
});

describe("E5 · First visit", () => {
  it("invites you to add the first, each suggestion opening the form with its name", () => {
    show([], { ...UP, due: [], next: [], paid: [], hasRules: false });
    expect(screen.getByRole("heading", { name: "Add what you pay regularly" })).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((l) => l.textContent)).toEqual(["", "Rent", "Phone", "Council tax", "Energy", "Netflix", "Spotify", "Add a recurring payment"]);
    expect(screen.getByRole("link", { name: "Council tax" })).toHaveAttribute("href", "/expenses/recurring/new?name=Council%20tax");
    expect(screen.getByRole("link", { name: "Add a recurring payment" })).toHaveAttribute("href", "/expenses/recurring/new");
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });
});

const NETFLIX: DetectionSuggestion = {
  name: "Netflix",
  nameKey: "netflix",
  frequency: "monthly",
  amountPence: 1099,
  dates: ["2026-09-20", "2026-10-20", "2026-11-20"],
  nextDate: "2026-12-20",
};

describe("E6 · the suggestion card", () => {
  it("asks the pinned question with Yes, add it and No", () => {
    render(<RecurringSuggestions suggestions={[NETFLIX]} />);
    const card = screen.getByRole("region", { name: "Is Netflix a monthly payment?" });
    expect(card).toHaveTextContent("Is Netflix a monthly payment? You paid £10.99 on 20 Sep, 20 Oct and 20 Nov.");
    expect(within(card).getByRole("button", { name: "Yes, add it" })).toHaveClass("h-button-card");
    expect(within(card).getByRole("button", { name: "No" })).toHaveClass("h-button-card");
  });

  it("E6y: Yes removes the card, stays here, and toasts with Undo, which brings the card back", async () => {
    actions.acceptDetectionAction.mockResolvedValue({ ruleId: "rule-9" });
    render(<RecurringSuggestions suggestions={[NETFLIX]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Yes, add it" })));
    expect(actions.acceptDetectionAction).toHaveBeenCalledWith("netflix");
    expect(screen.queryByRole("region", { name: /Netflix/ })).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Netflix is now a recurring payment");
    expect(toast).toHaveTextContent("£10.99 a month · next on 20 Dec");
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(actions.undoMakeRecurringAction).toHaveBeenCalledWith("rule-9");
    expect(screen.getByRole("region", { name: "Is Netflix a monthly payment?" })).toBeInTheDocument();
    expect(screen.queryByText("Netflix is now a recurring payment")).toBeNull();
  });

  it("E6n: No removes the card and toasts that we won't ask again, with Undo", async () => {
    render(<RecurringSuggestions suggestions={[NETFLIX]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "No" })));
    expect(actions.dismissDetectionAction).toHaveBeenCalledWith("netflix");
    expect(screen.queryByRole("region", { name: /Netflix/ })).toBeNull();
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Okay, we won't ask about Netflix again");
    expect(toast).toHaveTextContent("It stays a one-off expense");
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(actions.undoDismissDetectionAction).toHaveBeenCalledWith("netflix");
    expect(screen.getByRole("region", { name: "Is Netflix a monthly payment?" })).toBeInTheDocument();
  });

  it("keeps the card and says so when an answer can't be saved", async () => {
    actions.acceptDetectionAction.mockResolvedValue({ error: "We couldn't make this recurring." });
    render(<RecurringSuggestions suggestions={[NETFLIX]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Yes, add it" })));
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't make this recurring.");
    expect(screen.getByRole("region", { name: /Netflix/ })).toBeInTheDocument();
  });
});

describe("E3 · Coming up with nothing set up", () => {
  it("stays as an invitation that opens Recurring payments", () => {
    render(<ComingUp items={[]} hasRules={false} />);
    expect(screen.getByRole("heading", { name: "Coming up" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nothing coming up yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a recurring payment" })).toHaveAttribute("href", "/expenses/recurring");
  });

  it("with payments: what's left to pay, See all, and each due row", () => {
    render(<ComingUp items={UP.due} hasRules />);
    expect(screen.getByText("£122.98 left to pay")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all" })).toHaveAttribute("href", "/expenses/recurring");
    expect(screen.getByRole("link", { name: /Spotify/ })).toHaveTextContent("Due Tue 15 Dec");
  });
});

const PAY = { categories: cats, funds: [{ id: "fund-1", name: "Emergency savings" }], debts: [{ id: "debt-1", name: "Clearpay · Zara" }], today: TODAY };

describe("E7 · a payment's screen", () => {
  const netflix = rule("Netflix", 1099, "monthly", "2026-01-20", { nextDue: "2026-12-20" });

  it("shows the amount, its name and the rows in the board's order", () => {
    render(<RecurringPayment payment={netflix} {...PAY} />);
    expect(screen.getByRole("heading", { level: 1, name: "Recurring payment" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue("£10.99");
    expect(screen.getByText("Every month")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Netflix");
    const rows = screen.getAllByRole("button").filter((b) => b.hasAttribute("aria-label") && b.querySelector("[data-row-label]"));
    expect(rows.map((r) => r.getAttribute("aria-label"))).toEqual([
      "How often Monthly",
      "Next payment Sun 20 Dec",
      "Category Subscription",
      "Paid from Spending money",
      "Pays off a debt No",
    ]);
    expect(screen.getByRole("button", { name: "Pause this payment" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toHaveClass("h-button");
  });

  it("Save sends every field and goes back to Upcoming", async () => {
    render(<RecurringPayment payment={netflix} {...PAY} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Amount" }), { target: { value: "12.99" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Netflix Premium" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(actions.saveRuleAction).toHaveBeenCalledWith("Netflix", {
      name: "Netflix Premium",
      amountPence: 1299,
      categoryId: "subs",
      fundId: null,
      debtId: null,
      frequency: "monthly",
      nextDate: "2026-12-20",
    });
    expect(router.push).toHaveBeenCalledWith("/expenses/recurring");
  });

  it("shows a refusal under the field it belongs to", async () => {
    actions.saveRuleAction.mockResolvedValue({ error: "Enter a name for the payment.", field: "name" });
    render(<RecurringPayment payment={netflix} {...PAY} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription("Enter a name for the payment.");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("Delete asks first, then goes to All", async () => {
    render(<RecurringPayment payment={netflix} {...PAY} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("Delete Netflix?");
    expect(within(dialog).getByRole("button", { name: "Keep it" })).toBeInTheDocument();
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Delete payment" })));
    expect(actions.deleteRuleAction).toHaveBeenCalledWith("Netflix");
    expect(router.push).toHaveBeenCalledWith("/expenses/recurring?tab=all");
  });

  it("a paused payment offers Resume instead of Pause", async () => {
    render(<RecurringPayment payment={rule("Disney+", 799, "monthly", "2026-01-05", { status: { kind: "paused", until: "2027-02-05" } })} {...PAY} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Resume this payment" })));
    expect(actions.resumeAction).toHaveBeenCalledWith("Disney+");
  });
});

describe("E8 · a new recurring payment", () => {
  it("is a close form: the 56 amount, Name, Category pills with More, three picker rows and Add payment", () => {
    render(<NewRecurringPayment {...PAY} usage={{}} />);
    expect(screen.getByRole("heading", { level: 1, name: "New recurring payment" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveClass("text-amount");
    expect(screen.getByText("Tap to change")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { pressed: false }).length).toBeLessThanOrEqual(4);
    expect(screen.getByRole("button", { name: /^How often/ })).toHaveTextContent("Every month");
    const next = screen.getByRole("button", { name: /^Next payment/ });
    const box = next.closest("[data-picker-group]")!;
    expect([...box.querySelectorAll("button")].map((b) => b.getAttribute("aria-label")!.replace(/ (Every|Sun|Mon|Tue|Wed|Thu|Fri|Sat).*/, ""))).toEqual(["Next payment", "How often"]);
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveClass("h-picker");
    expect(screen.getByRole("button", { name: /^Paid from/ })).toHaveTextContent("Spending money");
    expect(screen.getByText("It shows in Coming up and comes out of your budget on the day.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add payment" })).toHaveClass("h-button");
  });

  it("a suggestion fills in the name and picks the category from it", () => {
    render(<NewRecurringPayment {...PAY} usage={{}} initialName="Council tax" />);
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Council tax");
    expect(screen.getByRole("button", { name: "Housing", pressed: true })).toBeInTheDocument();
    expect(screen.getByText("Suggested because it says council tax")).toBeInTheDocument();
  });

  it("Add payment sends the payment and goes to Upcoming", async () => {
    render(<NewRecurringPayment {...PAY} usage={{}} initialName="Council tax" />);
    fireEvent.change(screen.getByRole("textbox", { name: "Amount" }), { target: { value: "150" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add payment" })));
    expect(actions.createRuleAction).toHaveBeenCalledWith({
      name: "Council tax",
      amountPence: 15000,
      categoryId: "housing",
      fundId: null,
      debtId: null,
      frequency: "monthly",
      nextDate: TODAY,
    });
    expect(router.push).toHaveBeenCalledWith("/expenses/recurring");
  });

  it("says what's missing instead of sending", async () => {
    render(<NewRecurringPayment {...PAY} usage={{}} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add payment" })));
    expect(actions.createRuleAction).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveAttribute("aria-invalid", "true");
  });
});

describe("E6 after the page refreshes", () => {
  it("keeps the toast once the answered suggestion leaves the list, and Undo brings the card straight back", async () => {
    actions.acceptDetectionAction.mockResolvedValue({ ruleId: "rule-9" });
    const { rerender } = render(<RecurringSuggestions suggestions={[NETFLIX]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Yes, add it" })));
    rerender(<RecurringSuggestions suggestions={[]} />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Netflix is now a recurring payment");
    await act(async () => fireEvent.click(within(toast).getByRole("button", { name: "Undo" })));
    expect(screen.getByRole("region", { name: "Is Netflix a monthly payment?" })).toBeInTheDocument();
    rerender(<RecurringSuggestions suggestions={[NETFLIX]} />);
    expect(screen.getAllByRole("region", { name: "Is Netflix a monthly payment?" })).toHaveLength(1);
  });

  it("a second answer is a new toast with its own 8 seconds", async () => {
    const SPOTIFY = { ...NETFLIX, name: "Spotify", nameKey: "spotify", amountPence: 1199 };
    vi.useFakeTimers();
    try {
      render(<RecurringSuggestions suggestions={[NETFLIX, SPOTIFY]} />);
      const noFor = (name: string) => within(screen.getByRole("region", { name: `Is ${name} a monthly payment?` })).getByRole("button", { name: "No" });
      await act(async () => fireEvent.click(noFor("Netflix")));
      act(() => vi.advanceTimersByTime(6_000));
      await act(async () => fireEvent.click(noFor("Spotify")));
      act(() => vi.advanceTimersByTime(6_000));
      expect(screen.getByRole("status")).toHaveTextContent("Okay, we won't ask about Spotify again");
      act(() => vi.advanceTimersByTime(2_000));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("the toast goes after 8 seconds", async () => {
    vi.useFakeTimers();
    try {
      render(<RecurringSuggestions suggestions={[NETFLIX]} />);
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "No" })));
      expect(screen.getByRole("status")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(8000));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Fix round 1 · E7 and E2 show the next payment's amount", () => {
  const raised = rule("Netflix", 1099, "monthly", "2026-01-20", {
    prices: [
      { effectiveFrom: "2026-01-20", amountPence: 1099 },
      { effectiveFrom: "2026-12-20", amountPence: 1200 },
    ],
    nextPence: 1200,
    nextDue: "2026-12-20",
  });

  it("E7 edits £12.00, the price from 20 Dec, and Save sends it back unchanged", async () => {
    render(<RecurringPayment payment={raised} {...PAY} />);
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue("£12.00");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(actions.saveRuleAction).toHaveBeenCalledWith("Netflix", expect.objectContaining({ amountPence: 1200 }));
  });

  it("E2 lists it at £12.00 and counts £12.00 in the month", () => {
    show([raised], UP, "all");
    expect(screen.getByRole("link", { name: /^Netflix/ })).toHaveTextContent("£12.00");
    expect(screen.getByText("£12.00 a month")).toBeInTheDocument();
  });
});

describe("Fix round 1 · Pause only on Done", () => {
  const netflix = rule("Netflix", 1099, "monthly", "2026-01-20", { nextDue: "2026-12-20" });

  it("closing the sheet with Escape or a tap outside pauses nothing; Done pauses", async () => {
    render(<RecurringPayment payment={netflix} {...PAY} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause this payment" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pause this payment" }));
    fireEvent.click(document.querySelector("[data-scrim]")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    await act(async () => {});
    expect(actions.pauseAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pause this payment" }));
    await act(async () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Done" })));
    expect(actions.pauseAction).toHaveBeenCalledWith("Netflix", "2027-01-12");
  });
});

describe("Fix round 1 · an ended payment", () => {
  it("is shown read-only: what it was and when it ended, with no Save, Pause or Delete", () => {
    const ended = rule("Gym", 3500, "monthly", "2026-01-18", { nextDue: null, status: { kind: "ends", on: "2026-12-12" } });
    render(<RecurringPayment payment={ended} {...PAY} />);
    expect(screen.getByRole("heading", { level: 1, name: "Recurring payment" })).toBeInTheDocument();
    expect(screen.getByText("£35.00")).toBeInTheDocument();
    expect(screen.getByText("Gym")).toBeInTheDocument();
    expect(screen.getByText("Ended 12 Dec. Payments already added stay in your expenses.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Pause|Delete/ })).toBeNull();
  });
});

describe("Fix round 1 · the Delete confirmation", () => {
  it("announces its body", () => {
    render(<RecurringPayment payment={rule("Netflix", 1099, "monthly", "2026-01-20")} {...PAY} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription("No more payments will be added. Payments already added stay in your expenses.");
  });
});
