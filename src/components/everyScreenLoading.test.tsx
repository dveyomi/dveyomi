import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ path: "/", query: "", back: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/trail", () => ({ stepsBackTo: () => 1, pathBefore: () => undefined, jumpBack: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: nav.push, back: nav.back }),
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(nav.query),
}));

import { enGB as en } from "@/i18n/messages";
import { forgetFormFacts, keepFormFacts, type FormFacts } from "@/lib/formFacts";
import { keepOpened } from "@/lib/openedRow";
import { keepPlanRows } from "@/lib/planRows";
import { ScreenHeader, SkeletonForm } from "./ds";
import { CoverLoading, MoveLoading, PlanLoading, ReviewLoading, SplitLoading } from "./budgetMoneyLoading";
import { EditWithdrawalLoading, NewWithdrawalLoading, TripCashLoading } from "./cashLoading";
import { DebtLoading, FundLoading, FundToTripLoading, PaidOffLoading } from "./fundLoading";
import { EditCategoryLoading, EditDebtLoading, EditFundLoading, NewCategoryLoading, NewDebtLoading, NewFundLoading } from "./lookLoading";
import { AccountLoading, DatesLoading, ImportLoading, LanguageLoading } from "./settingsLoading";
import { EditTripLoading, NewTripLoading, PaidBeforeLoading, StopLoading, TripsLoading } from "./tripsLoading";
import { VoiceLoading } from "./VoiceLoading";

const facts: FormFacts = {
  today: "2026-12-28",
  categories: [
    { id: "g", name: "Grocery", kind: "need", icon: "cart", colour: "2" },
    { id: "s", name: "Shopping", kind: "want", icon: null, colour: null },
  ],
  funds: [
    { id: "f", name: "Rainy day", balancePence: 5000, icon: null, colour: "3", targetPence: 20000, targetDate: null, kind: "saving" },
    { id: "p", name: "Japan pot", balancePence: 9000, icon: null, colour: null, targetPence: null, targetDate: null, kind: "trip" },
  ],
  trips: [
    { id: "t", name: "Taiwan", startDate: "2026-12-04", endDate: "2027-01-15", fundId: null, flag: null, budgetPence: null },
    { id: "j", name: "Japan", startDate: "2027-04-01", endDate: "2027-04-10", fundId: "p", flag: null, budgetPence: 150000 },
  ],
  cashSources: {},
  debts: [{ id: "c", name: "Clearpay", leftPence: 15000 }],
  allDebts: [
    { id: "c", name: "Clearpay", icon: null, colour: null, owedPence: 20000, paidPence: 5000, leftPence: 15000, percent: 25, payBy: null, monthlyPence: 5000, ruleIds: ["r"], rules: [{ id: "r", name: "Clearpay monthly" }] },
  ],
  usage: {},
};

const sweeps = (c: HTMLElement) => [...c.querySelectorAll(".skeleton-sweep")];

type Case = [name: string, path: string, query: string, Loading: ComponentType, words: string[], heading: string | null];
const cases: Case[] = [
  ["New category", "/budget/categories/new", "", NewCategoryLoading, [en.category.kindLabel, en.category.budgetEach, en.category.createCategory], en.category.newTitle],
  ["Edit category", "/budget/g/edit", "", EditCategoryLoading, [en.category.kindLabel, en.category.budgetEach, en.category.saveChanges], en.category.editTitle],
  ["New fund", "/budget/funds/new", "", NewFundLoading, [en.saving.targetLabel, en.saving.addFund], en.saving.newFund],
  ["Edit fund", "/budget/funds/f/edit", "", EditFundLoading, [en.saving.targetLabel, "£200", en.category.saveChanges], en.saving.editFund],
  ["New debt", "/budget/debts/new", "", NewDebtLoading, [en.debts.leftNow, en.debts.addDebt], en.debts.newDebt],
  ["Edit debt", "/budget/debts/c/edit", "", EditDebtLoading, [en.debts.monthlyRow, "£50.00", "Clearpay monthly"], en.debts.editDebt],
  ["A fund", "/budget/funds/f", "", FundLoading, ["Rainy day", "£50.00", en.saving.addMoney, en.saving.withdraw, en.saving.moneyInOut], null],
  ["A debt", "/budget/debts/c", "", DebtLoading, ["Clearpay", "£150.00", en.debts.logPayment, "Clearpay monthly", en.debts.payments], null],
  ["Paid off", "/budget/debts/paid-off", "", PaidOffLoading, [], en.debts.paidOff],
  ["Turn into a trip", "/budget/funds/f/trip", "", FundToTripLoading, [en.trips.convertSpentStep, en.trips.convertSubmit], en.trips.turnIntoTrip],
  ["Edit budget", "/budget/edit", "", PlanLoading, [en.editor.income, en.editor.savings, "Grocery", "Shopping"], en.budget.editTitle],
  ["Next budget", "/budget/edit", "from=review", PlanLoading, ["Grocery"], en.editor.nextBudgetTitle],
  ["Cover the overspend", "/budget/cover", "", CoverLoading, [en.budget.takeItFrom], en.budget.coverTitle],
  ["Move money", "/budget/cover", "category=g", CoverLoading, [en.budget.takeItFrom], en.budget.moveMoney],
  ["Move to funds", "/budget/move", "", MoveLoading, [en.saving.waitingToBeMoved, en.saving.splitAcross, "Rainy day"], en.saving.moveToFunds],
  ["Review", "/review", "", ReviewLoading, [], en.review.screenTitle],
  ["Split it", "/review/split", "", SplitLoading, [en.review.leftOverLabel, en.review.splitAcross, en.review.nextBudget, "Rainy day"], en.review.splitTitle],
  ["Take out cash", "/expenses/cash/new", "", NewWithdrawalLoading, [en.cash.currency, en.cash.date], null],
  ["Edit withdrawal", "/expenses/cash/w", "", EditWithdrawalLoading, [en.cash.save], null],
  ["Trip cash", "/expenses/trips/t/cash", "", TripCashLoading, [en.tripEnd.whatHappened, en.tripEnd.kept, en.tripEnd.spent, en.tripEnd.confirm], en.tripEnd.cashTitle],
  ["Trips", "/expenses/trips", "", TripsLoading, [en.trips.now, "Taiwan", en.trips.comingUp, "Japan"], null],
  ["New trip", "/expenses/trips/new", "", NewTripLoading, [en.trips.dates, en.trips.setBudget], null],
  ["Edit trip", "/expenses/trips/t/edit", "", EditTripLoading, [en.trips.dates, en.trips.setBudget], null],
  ["Paid before", "/expenses/trips/t/before", "", PaidBeforeLoading, [en.paidBefore.addNew, en.paidBefore.choose], en.paidBefore.title],
  ["A stop", "/expenses/trips/t/stops/x", "", StopLoading, [en.trips.stopSpent, en.trips.removeStop], null],
  ["Voice", "/expenses/voice", "", VoiceLoading, [en.voice.intro, en.voice.read, en.voice.tripChip("Taiwan")], en.voice.title],
  ["Budget dates", "/settings/dates", "", DatesLoading, [en.prefs.eachBudgetStarts, en.common.save], en.prefs.budgetDates],
  ["Account", "/settings/account", "", AccountLoading, [en.prefs.email, en.prefs.download, en.prefs.deleteTitle], en.prefs.account],
  ["Language and currency", "/settings/language", "", LanguageLoading, ["English"], en.prefs.languageCurrency],
  ["Import", "/settings/import", "", ImportLoading, [en.importer.fileLabel, en.importer.chooseFileButton], en.importer.screenTitle],
];

describe("every other screen while it loads (R111)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    nav.back.mockReset();
    nav.push.mockReset();
    nav.query = "";
  });
  afterEach(() => {
    vi.useRealTimers();
    forgetFormFacts();
  });

  it.each(cases)("%s has its title and words at once, with nothing to tap but the way back", (_, path, query, Loading, words, heading) => {
    keepFormFacts(facts);
    nav.path = path;
    nav.query = query;
    const { container } = render(<Loading />);
    for (const text of words) expect(screen.getAllByText(text).length, text).toBeGreaterThan(0);
    if (heading) expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([heading]);
    const busy = container.querySelector("[aria-busy='true']")!;
    expect(busy).toHaveAttribute("inert");
    for (const button of screen.queryAllByRole("button")) {
      if (!busy.contains(button) && !["Back", "Close"].includes(button.getAttribute("aria-label") ?? "")) expect(button).toBeDisabled();
    }
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getAllByText("Loading")).toHaveLength(1);
  });

  it.each(cases)("%s still draws before the app has loaded anything", (_, path, query, Loading, _words, heading) => {
    nav.path = path;
    nav.query = query;
    const { container } = render(<Loading />);
    expect(container.querySelector("[aria-busy='true']")!.textContent!.length + sweeps(container).length).toBeGreaterThan(3);
    if (heading) expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(heading);
  });

  it("a form inside a SkeletonForm leaves its own header out: the tappable one is above it", () => {
    render(
      <>
        <ScreenHeader kind="close" title="Real" backHref="/budget" />
        <SkeletonForm>
          <ScreenHeader kind="close" title="Copy" backHref="/budget" />
        </SkeletonForm>
      </>,
    );
    expect(screen.queryByText("Copy")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it("Edit budget keeps the room its Left over row had last time, so the categories don't move", () => {
    keepFormFacts(facts);
    nav.path = "/budget/edit";
    const { container, unmount } = render(<PlanLoading />);
    expect(container.querySelectorAll("[data-skeleton-row]")).toHaveLength(0);
    unmount();
    keepPlanRows(1);
    const again = render(<PlanLoading />);
    expect(again.container.querySelectorAll("[data-skeleton-row]")).toHaveLength(1);
    keepPlanRows(0);
  });

  it("a category's budget isn't known yet, so it is a shape and never £0", () => {
    keepFormFacts(facts);
    nav.path = "/budget/g/edit";
    const { container } = render(<EditCategoryLoading />);
    expect(screen.getByDisplayValue("Grocery")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("£0")).toBeNull();
    expect(sweeps(container)).toHaveLength(1);
  });

  it("a fund or debt never says it has no money or payments before it knows", () => {
    keepFormFacts(facts);
    nav.path = "/budget/funds/f";
    const { unmount } = render(<FundLoading />);
    expect(screen.queryByText(en.saving.noMoney)).toBeNull();
    unmount();
    nav.path = "/budget/debts/c";
    render(<DebtLoading />);
    expect(screen.queryByText(en.debts.noPayments)).toBeNull();
  });

  it("a trip with a budget opens with it on and its amount, one without with it off", () => {
    keepFormFacts(facts);
    nav.path = "/expenses/trips/j/edit";
    const { container, unmount } = render(<EditTripLoading />);
    expect(screen.getByRole("switch")).toBeChecked();
    expect(container.querySelector<HTMLInputElement>('[inputmode="decimal"]')?.value).toContain("1,500");
    unmount();
    nav.path = "/expenses/trips/t/edit";
    render(<EditTripLoading />);
    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("a withdrawal shows everything its row knew", () => {
    keepFormFacts(facts);
    nav.path = "/expenses/cash/w";
    keepOpened("/expenses/cash/w", {
      name: "",
      withdrawal: { id: "w", date: "2026-12-13", createdAt: "", currency: "TWD", localAmount: 250000, homeAmount: 5903, leftLocal: 0, leftHome: 0, note: "Airport", fundId: null, used: true },
    });
    const { container } = render(<EditWithdrawalLoading />);
    expect(screen.getByDisplayValue("Airport")).toBeInTheDocument();
    expect(screen.getByText(en.cash.used)).toBeInTheDocument();
    expect(sweeps(container)).toHaveLength(0);
  });

  it("a stop shows its name from the row", () => {
    keepFormFacts(facts);
    nav.path = "/expenses/trips/t/stops/x";
    keepOpened("/expenses/trips/t/stops/x", { name: "Taipei", dateLabel: "4 – 9 Dec" });
    render(<StopLoading />);
    expect(screen.getByRole("heading", { name: "Taipei" })).toBeInTheDocument();
    expect(screen.getByText(/4 – 9 Dec/)).toBeInTheDocument();
  });
});
