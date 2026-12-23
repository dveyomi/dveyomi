import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import { monthlyOn } from "@/lib/calc";
import { Setup, SETUP_DRAFT_KEY } from "./Setup";

const { finishSetup } = vi.hoisted(() => ({ finishSetup: vi.fn() }));
vi.mock("./actions", () => ({ finishSetup }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }) }));

// Calendar maths on a fixed day: nothing here reaches the database.
const TODAY = "2026-12-21";
const pay = { ...monthlyOn(24), nonworking: "before" as const };
const props = { today: TODAY, pay, holidays: [], currency: "GBP" as const, later: false };

const continueButton = () => screen.getByRole("button", { name: "Continue" });

async function toStep2() {
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  fireEvent.change(screen.getByRole("textbox", { name: "How much comes in each payday" }), { target: { value: "4,286.23" } });
  fireEvent.click(continueButton());
}

describe("Setup (A1b → A2 → A3 → A3b)", () => {
  beforeEach(() => {
    localStorage.clear();
    finishSetup.mockReset().mockResolvedValue({ ok: true });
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
    render(<Setup {...props} />);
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
    render(<Setup {...props} />);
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
  });
});
