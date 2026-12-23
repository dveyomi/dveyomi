import { Component, type ReactNode } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import { monthlyOn } from "@/lib/calc";
import { SETUP_DRAFT_KEY, SETUP_DRAFT_VERSION } from "@/lib/setupDraft";
import { Setup } from "./Setup";

const { finishSetup } = vi.hoisted(() => ({ finishSetup: vi.fn() }));
vi.mock("./actions", () => ({ finishSetup }));
// The real module, so Setup's redirect check (unstable_rethrow) is Next's own.
vi.mock("next/navigation", async (actual) => ({
  ...(await actual<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));

// Calendar maths on a fixed day: nothing here reaches the database.
const TODAY = "2026-12-21";
const pay = { ...monthlyOn(24), nonworking: "before" as const };
const props = { today: TODAY, pay, holidays: [], currency: "GBP" as const, later: false, userId: "user-1" };
/** What a server action that ends in redirect() does on the client: its promise rejects. */
const redirected = () => Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/expenses;307;" });

/** Catches the redirect the way Next's router does, so the test sees what's left on screen. */
class RedirectBoundary extends Component<{ children: ReactNode }, { gone: boolean }> {
  state = { gone: false };
  static getDerivedStateFromError() {
    return { gone: true };
  }
  render() {
    return this.state.gone ? <p>redirected</p> : this.props.children;
  }
}

const continueButton = () => screen.getByRole("button", { name: "Continue" });

async function toStep2() {
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  fireEvent.change(screen.getByRole("textbox", { name: "How much comes in each payday" }), { target: { value: "4,286.23" } });
  fireEvent.click(continueButton());
}

describe("Setup (A1b → A2 → A3 → A3b)", () => {
  beforeEach(() => {
    localStorage.clear();
    finishSetup.mockReset().mockRejectedValue(redirected());
  });

  it("A1b: three steps, Start, and Set up later to Expenses (A5)", () => {
    render(<Setup {...props} />);
    expect(screen.getByRole("heading", { name: "Set up your budget" })).toBeInTheDocument();
    for (const t of ["When you get paid", "Your categories", "Savings"]) expect(screen.getByText(t)).toBeInTheDocument();
    expect(screen.getByText("Stop any time: what you’ve done is kept, and you carry on from Budget.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set up later" })).toHaveAttribute("href", "/expenses");
  });

  it("A2: payday, next payday (a Thursday the 24th), home currency, income and the working-day tip", () => {
    render(<Setup {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("heading", { name: "When do you get paid?" })).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Payday 24th of each month" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next payday Thu 24 Dec" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Home currency £ Pound sterling" })).toBeInTheDocument();
    expect(screen.getByText(/If payday is a weekend or bank holiday, your budget starts the working day before/)).toBeInTheDocument();
  });

  it("A2p: Payday opens How are you paid?; the last working day hides the day row", () => {
    render(<Setup {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Payday 24th of each month" }));
    const sheet = screen.getByRole("dialog", { name: "How are you paid?" });
    expect(within(sheet).getByRole("button", { name: "Day of the month 24th" })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("radio", { name: /On the last working day/ }));
    expect(within(sheet).queryByRole("button", { name: /Day of the month/ })).toBeNull();
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Payday Last working day of each month" })).toBeInTheDocument();
  });

  it("A2: Next payday opens the date picker, and picking the 26th makes payday the 26th", () => {
    render(<Setup {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Next payday Thu 24 Dec" }));
    const sheet = screen.getByRole("dialog", { name: "Next payday" });
    fireEvent.click(within(sheet).getByRole("button", { name: /26 December/ }));
    expect(screen.getByRole("button", { name: "Payday 26th of each month" })).toBeInTheDocument();
  });

  it("A2a: Home currency lists the six with their symbols", () => {
    render(<Setup {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Home currency £ Pound sterling" }));
    const sheet = screen.getByRole("dialog", { name: "Home currency" });
    expect(within(sheet).getAllByRole("radio")).toHaveLength(6);
    fireEvent.click(within(sheet).getByRole("radio", { name: /Euro/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Home currency € Euro" })).toBeInTheDocument();
    expect(screen.getByText("€")).toBeInTheDocument();
  });

  it("A2: Continue needs the income", () => {
    render(<Setup {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(continueButton());
    expect(screen.getByText("Add how much comes in each payday.")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
  });

  it("A3: the seven ticked and Gifts not; at least one; Add your own adds a ticked one", async () => {
    render(<Setup {...props} />);
    await toStep2();
    expect(screen.getByRole("heading", { name: "Pick your categories" })).toBeInTheDocument();
    // David, 23 Dec: amounts are shared out on Budget (an amounts step comes later, with its own board).
    expect(screen.getByText("Untick any you don't need. You'll share your money between them on the Budget tab.")).toBeInTheDocument();
    const ticked = screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked);
    expect(ticked).toHaveLength(7);
    expect(screen.getByRole("checkbox", { name: "Gifts" })).not.toBeChecked();
    expect(screen.getByText("Your choices are saved, so you can leave and come back.")).toBeInTheDocument();
    for (const c of screen.getAllByRole("checkbox")) if ((c as HTMLInputElement).checked) fireEvent.click(c);
    fireEvent.click(continueButton());
    expect(screen.getByText("Pick at least one category.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add your own" }));
    const sheet = screen.getByRole("dialog", { name: "Add a category" });
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Name" }), { target: { value: "Pets" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Add" }));
    expect(screen.getByRole("checkbox", { name: "Pets" })).toBeChecked();
  });

  it("A3b: Emergency savings at £400.00 by default; Start budgeting saves it all", async () => {
    render(
      <RedirectBoundary>
        <Setup {...props} />
      </RedirectBoundary>,
    );
    await toStep2();
    fireEvent.click(continueButton());
    expect(screen.getByRole("heading", { name: "Start a savings fund" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Emergency savings", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Emergency savings");
    expect(screen.getByRole("textbox", { name: "Set aside each payday" })).toHaveValue("400.00");
    fireEvent.click(screen.getByRole("button", { name: "Holiday" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Holiday");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start budgeting" })));
    expect(finishSetup).toHaveBeenCalledWith(
      {
        pay: { schedule: "monthly_date", startDay: 24, anchor: null },
        currency: "GBP",
        incomePence: 428623,
        categories: [
          { name: "Grocery", kind: "need" },
          { name: "Eating out & Socialising", kind: "want" },
          { name: "Transport", kind: "need" },
          { name: "Housing", kind: "need" },
          { name: "Shopping", kind: "want" },
          { name: "Subscription", kind: "need" },
          { name: "Health and fitness", kind: "want" },
        ],
        fund: { name: "Holiday", amountPence: 40000 },
      },
      false,
    );
  });

  it("A3b: Skip for now saves no fund", async () => {
    render(
      <RedirectBoundary>
        <Setup {...props} />
      </RedirectBoundary>,
    );
    await toStep2();
    fireEvent.click(continueButton());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Skip for now" })));
    expect(finishSetup).toHaveBeenCalledWith(expect.objectContaining({ fund: null }), false);
  });

  it("shows what saving refused", async () => {
    finishSetup.mockResolvedValue({ error: "We couldn't set up your budget." });
    render(<Setup {...props} />);
    await toStep2();
    fireEvent.click(continueButton());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start budgeting" })));
    expect(screen.getByText("We couldn't set up your budget.")).toBeInTheDocument();
    // Refused, so the answers are put back for another try.
    expect(JSON.parse(localStorage.getItem(SETUP_DRAFT_KEY)!)).toMatchObject({ step: 3, user: "user-1" });
  });

  it("forgets the answers once setup is saved, before the action's redirect", async () => {
    let finish: (e: Error) => void = () => {};
    finishSetup.mockImplementation(() => new Promise((_, reject) => (finish = reject)));
    render(
      <RedirectBoundary>
        <Setup {...props} />
      </RedirectBoundary>,
    );
    await toStep2();
    fireEvent.click(continueButton());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start budgeting" })));
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
    // Still step 3 while it saves: no flash back to A1b.
    expect(screen.getByRole("heading", { name: "Start a savings fund" })).toBeInTheDocument();
    await act(async () => finish(redirected()));
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
    expect(screen.getByText("redirected")).toBeInTheDocument();
  });

  it("a save that throws (offline, a server error) keeps the answers and says so", async () => {
    finishSetup.mockRejectedValue(new Error("Failed to fetch"));
    render(
      <RedirectBoundary>
        <Setup {...props} />
      </RedirectBoundary>,
    );
    await toStep2();
    fireEvent.click(continueButton());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start budgeting" })));
    expect(screen.queryByText("redirected")).toBeNull();
    expect(screen.getByText("We couldn't set up your budget. Check your connection and try again.")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(SETUP_DRAFT_KEY)!)).toMatchObject({ step: 3, user: "user-1", incomeText: "4,286.23" });
  });

  it("the action's redirect still clears the answers and is left to Next", async () => {
    render(
      <RedirectBoundary>
        <Setup {...props} />
      </RedirectBoundary>,
    );
    await toStep2();
    fireEvent.click(continueButton());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start budgeting" })));
    expect(screen.getByText("redirected")).toBeInTheDocument();
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
  });

  it("Back is off while saving, so the answers aren't stored again", async () => {
    let finish: (e: Error) => void = () => {};
    finishSetup.mockImplementation(() => new Promise((_, reject) => (finish = reject)));
    render(
      <RedirectBoundary>
        <Setup {...props} />
      </RedirectBoundary>,
    );
    await toStep2();
    fireEvent.click(continueButton());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start budgeting" })));
    const back = screen.getByRole("button", { name: "Back" });
    expect(back).toBeDisabled();
    fireEvent.click(back);
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
    expect(screen.getByRole("heading", { name: "Start a savings fund" })).toBeInTheDocument();
    await act(async () => finish(redirected()));
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
  });

  it("never shows another person's answers left on this browser", () => {
    localStorage.setItem(SETUP_DRAFT_KEY, JSON.stringify({ v: SETUP_DRAFT_VERSION, user: "someone-else", step: 3, fundName: "Their fund" }));
    render(<Setup {...props} />);
    expect(screen.getByRole("heading", { name: "Set up your budget" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("a corrupt draft falls back to the defaults instead of crashing", async () => {
    localStorage.setItem(
      SETUP_DRAFT_KEY,
      JSON.stringify({ v: SETUP_DRAFT_VERSION, user: "user-1", step: 7, own: null, ticked: "x", pay: { schedule: "weekly" }, currency: "XYZ" }),
    );
    render(<Setup {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("button", { name: "Payday 24th of each month" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Home currency £ Pound sterling" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "How much comes in each payday" }), { target: { value: "100" } });
    fireEvent.click(continueButton());
    expect(screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked)).toHaveLength(7);
  });

  it("moves focus to each step's heading, so the new step is announced", async () => {
    render(<Setup {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("heading", { name: "When do you get paid?" })).toHaveFocus();
    fireEvent.change(screen.getByRole("textbox", { name: "How much comes in each payday" }), { target: { value: "100" } });
    fireEvent.click(continueButton());
    expect(screen.getByRole("heading", { name: "Pick your categories" })).toHaveFocus();
  });

  it("R117: the answers are kept, so coming back carries on where it stopped", async () => {
    const { unmount } = render(<Setup {...props} />);
    await toStep2();
    fireEvent.click(screen.getByRole("checkbox", { name: "Gifts" }));
    unmount();
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).not.toBeNull();
    render(<Setup {...props} />);
    expect(screen.getByRole("heading", { name: "Pick your categories" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Gifts" })).toBeChecked();
  });

  it("A7: from Budget or Expenses (later), step 1 straight away with ✕, titled Set up your budget", () => {
    render(<Setup {...props} later />);
    expect(screen.getByRole("heading", { level: 1, name: "Set up your budget" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "When do you get paid?" })).toBeInTheDocument();
  });

  it("in 繁體中文 the categories are offered in Chinese", async () => {
    render(
      <I18nProvider locale="zh-TW" currency="TWD">
        <Setup {...props} currency="TWD" />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "開始" }));
    fireEvent.change(screen.getByRole("textbox", { name: "每次發薪會入帳多少？" }), { target: { value: "50000" } });
    fireEvent.click(screen.getByRole("button", { name: "繼續" }));
    expect(screen.getByRole("checkbox", { name: "日常採買" })).toBeChecked();
    expect(screen.getByText("不需要的取消勾選即可。之後可以在「預算」分頁把錢分給各類別。")).toBeInTheDocument();
  });
});
