import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatLocal } from "@/lib/cashCurrency";
import { NameTakenError } from "@/lib/data/budgetEdit";
import { FundShortError } from "@/lib/data/funds";
import { LeftoverChangedError, SplitChoiceError, UndoRefusedError } from "@/lib/data/review";
import { StopOverlapError, TripCostLinkedError, TripOverlapError } from "@/lib/data/trips";
import { localizeError } from "./errors";
import { DEFAULT_I18N, makeI18n } from "./format";

const zh = makeI18n("zh-TW", "TWD");

describe("localizeError", () => {
  it("keeps the English message in English", () => {
    const e = new NameTakenError("Rent");
    expect(localizeError(e, DEFAULT_I18N)).toBe(e.message);
  });

  it("rebuilds messages in Chinese, with names, months, dates and amounts", () => {
    expect(localizeError(new NameTakenError("房租"), zh)).toBe("你已經有一個叫「房租」的類別了。");
    expect(localizeError(new FundShortError("旅遊", 125000), zh)).toBe("「旅遊」只有 NT$1,250。");
    expect(localizeError(new LeftoverChangedError("October", "2026-10-25"), zh)).toBe("你回顧時10月的金額有變動。請確認新的金額後再試一次。");
    expect(localizeError(new TripOverlapError({ name: "台北", startDate: "2026-12-01", endDate: "2026-12-15" }), zh)).toBe(
      "這些日期和你的旅程「台北」（2026年12月1日 – 12月15日）重疊了。旅程不能重疊。",
    );
    expect(localizeError(new StopOverlapError("清邁"), zh)).toBe("這些日期和清邁重疊了。請選其他日期，或先移除清邁。");
    expect(localizeError(new StopOverlapError("Chiang Mai"), DEFAULT_I18N)).toBe("These dates overlap Chiang Mai. Pick other dates, or remove Chiang Mai first.");
  });

  it("words the split and undo refusals in both languages", () => {
    expect(localizeError(new SplitChoiceError(), DEFAULT_I18N)).toBe(new SplitChoiceError().message);
    expect(localizeError(new UndoRefusedError(), DEFAULT_I18N)).toBe(new UndoRefusedError().message);
    expect(localizeError(new SplitChoiceError(), zh)).toBe("金額加起來必須等於剩下的錢，每個基金只能出現一次。");
    expect(localizeError(new UndoRefusedError(), zh)).toBe("這次回顧已經不能復原了。");
  });

  it("words a trip cost already paid with an expense in both languages", () => {
    expect(localizeError(new TripCostLinkedError(), DEFAULT_I18N)).toBe(new TripCostLinkedError().message);
    expect(localizeError(new TripCostLinkedError(), zh)).toBe("這筆已付，已記入支出。");
  });

  it("falls back to the error's own message for anything unknown", () => {
    expect(localizeError(new Error("boom"), zh)).toBe("boom");
  });
});

/** An error as the data layer throws it: a name, its own message, and any details. */
const thrown = (name: string, details: object = {}, message = "own message") => Object.assign(new Error(message), { name }, details);

const PLAIN = [
  ["CategoryInUseError", "categoryInUse"],
  ["SavingsMovedError", "savingsMoved"],
  ["NoBudgetError", "noBudget"],
  ["BudgetChangedError", "budgetChanged"],
  ["SavingsAlreadyMovedError", "savingsAlreadyMoved"],
  ["SplitTotalError", "splitTotal"],
  ["FundNotFoundError", "fundNotFound"],
  ["DebtNotFoundError", "debtNotFound"],
  ["InsufficientFundsError", "insufficientFunds"],
  ["SameFundError", "sameFund"],
  ["FundChangeGoneError", "fundChangeGone"],
  ["FundNotEmptyError", "fundNotEmpty"],
  ["FundInUseError", "fundInUse"],
  ["ImportBatchNotFoundError", "importNotFound"],
  ["AlreadyOnboardedError", "alreadyOnboarded"],
  ["RuleNotFoundError", "ruleNotFound"],
  ["RecurringChangedError", "recurringChanged"],
  ["NotRecurringError", "notRecurring"],
  ["AlreadyReviewedError", "alreadyReviewed"],
  ["PeriodNotEndedError", "periodNotEnded"],
  ["ReviewNotFoundError", "reviewNotFound"],
  ["OverspendChoiceError", "overspendChoice"],
  ["RaiseRefusedError", "raiseRefused"],
  ["SplitChoiceError", "splitChoice"],
  ["UndoRefusedError", "undoRefused"],
  ["MissingReferenceError", "missingReference"],
  ["PaymentNotMatchedError", "paymentNotMatched"],
  ["ExpenseUndoRefusedError", "expenseUndoRefused"],
  ["TransactionNotFoundError", "transactionNotFound"],
  ["DuplicateOccurrenceError", "duplicateOccurrence"],
  ["TripNotFoundError", "tripNotFound"],
  ["TripCostLinkedError", "tripCostLinked"],
  ["WithdrawalUsedError", "withdrawalUsed"],
  ["WithdrawalNotFoundError", "withdrawalNotFound"],
  ["NoCashLeftError", "noCashLeft"],
  ["TripNotCurrentError", "tripNotCurrent"],
] as const;

describe("localizeError: every error in both languages", () => {
  it.each(PLAIN)("%s", (name, key) => {
    for (const i18n of [DEFAULT_I18N, zh]) expect(localizeError(thrown(name), i18n)).toBe(i18n.m.errors[key]);
  });

  it.each([
    ["NameTakenError", { takenName: "Rent" }, "You already have a category called Rent."],
    ["NameTakenError", {}, "Another category already has that name."],
    ["FundNameTakenError", { takenName: "Holiday" }, "You already have a fund called Holiday."],
    ["FundNameTakenError", {}, "You already have a fund with that name."],
    ["DebtNameTakenError", { takenName: "Card" }, "You already have a debt called Card."],
    ["DebtNameTakenError", {}, "You already have a debt with that name."],
    ["FundShortError", { fundName: "Holiday", balancePence: 1250 }, "Holiday only has £12.50."],
    ["FundShortError", { fundName: "Holiday", balancePence: -5 }, "Holiday only has £0.00."],
    ["LeftoverChangedError", { overspendStart: "2026-10-25" }, "Your October figures changed while you were reviewing. Check the new amount and try again."],
    ["LeftoverChangedError", {}, "Your leftover changed while you were reviewing. Reload to see the latest figure."],
    ["TripOverlapError", { other: null }, "These dates overlap another trip. Trips can't overlap."],
    ["StopOverlapError", { place: "Taipei" }, "These dates overlap Taipei. Pick other dates, or remove Taipei first."],
    ["NotEnoughCashError", { left: 112300, currency: "TWD" }, `You have ${formatLocal(112300, "TWD", "en-GB")} in cash. Take out more cash first, or lower the amount.`],
  ])("%s with %j", (name, details, message) => {
    expect(localizeError(thrown(name, details), DEFAULT_I18N)).toBe(message);
  });

  it("reads the daily feedback limit from the error, or keeps its message when there is no number", () => {
    expect(localizeError(thrown("FeedbackLimitError", {}, "limit of 20 a day"), DEFAULT_I18N)).toBe(DEFAULT_I18N.m.errors.feedbackLimit(20));
    expect(localizeError(thrown("FeedbackLimitError"), zh)).toBe("own message");
  });

  it.each(["constructor", "toString", "__proto__"])("treats an error named %s as unknown", (name) => {
    expect(localizeError(thrown(name), zh)).toBe("own message");
  });
});

/** Errors worded where they are caught, not in localizeError. A new one needs a reason here. */
const WORDED_ELSEWHERE: Record<string, string> = {
  BankHolidaysUnavailableError: "a server job; nobody sees it",
  CategoryShortError: "budget/cover/actions.ts",
  CoverChangedError: "budget/cover/actions.ts",
  ImportFileError: "thrown with its message already in the user's language",
  MoveChangedError: "budget/cover/actions.ts",
  NextAlreadyAddedError: "expenses/recurring/actions.ts",
  NotRepeatableError: "expenses/actions.ts",
};

it("no error class is left without a translated message", () => {
  const names = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    .flatMap((f) => [...readFileSync(join("src", f), "utf8").matchAll(/this\.name = "(\w+Error)"/g)].map((m) => m[1]));
  expect(names.length).toBeGreaterThan(40);
  const listed = (name: string) => localizeError(thrown(name, {}, "own 1 message"), zh) !== "own 1 message";
  expect(names.filter((n) => !listed(n) && !(n in WORDED_ELSEWHERE))).toEqual([]);
});
