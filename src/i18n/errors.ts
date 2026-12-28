import { formatTripRange, type IsoDate } from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";
import type { I18n } from "./format";

/** Details some errors keep so their message can be rebuilt in any language. */
type Details = {
  takenName?: string;
  balancePence?: number;
  fundName?: string;
  overspendStart?: IsoDate;
  other?: { name: string; startDate: IsoDate; endDate: IsoDate } | null;
  left?: number;
  currency?: string;
  place?: string;
};

type Messages = I18n["m"]["errors"];
type PlainKey = { [K in keyof Messages]: Messages[K] extends string ? K : never }[keyof Messages];

/** Errors whose message is always the same: the error's name, and its message in `errors`. */
const PLAIN = new Map<string, PlainKey>([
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
]);

/** Errors whose message is built from the details they carry. */
const DETAILED = new Map<string, (e: Error & Details, i18n: I18n) => string>([
  ["NameTakenError", ({ takenName }, { m }) => (takenName ? m.errors.categoryTaken(takenName) : m.errors.categoryTakenAny)],
  ["FundNameTakenError", ({ takenName }, { m }) => (takenName ? m.errors.fundTaken(takenName) : m.errors.fundTakenAny)],
  ["DebtNameTakenError", ({ takenName }, { m }) => (takenName ? m.errors.debtTaken(takenName) : m.errors.debtTakenAny)],
  ["FeedbackLimitError", feedbackLimit],
  ["FundShortError", (e, { m, fmt }) => m.errors.fundShort(e.fundName ?? "", fmt.money(Math.max(0, e.balancePence ?? 0)))],
  ["LeftoverChangedError", leftoverChanged],
  ["TripOverlapError", tripOverlap],
  ["StopOverlapError", (e, { m }) => m.errors.stopOverlap(e.place ?? "")],
  ["NotEnoughCashError", (e, { m, locale }) => m.errors.notEnoughCash(formatLocal(e.left ?? 0, e.currency ?? "GBP", locale))],
]);

/** The limit is a number in the error's own message. */
function feedbackLimit({ message }: Error, { m }: I18n): string {
  const n = /\d+/.exec(message);
  return n ? m.errors.feedbackLimit(Number(n[0])) : message;
}

function leftoverChanged({ overspendStart }: Details, { m, fmt }: I18n): string {
  return overspendStart ? m.errors.overspendChanged(fmt.month(overspendStart.slice(0, 7))) : m.errors.leftoverChanged;
}

function tripOverlap({ other }: Details, { m, locale }: I18n): string {
  return other ? m.errors.tripOverlap(other.name, formatTripRange(other.startDate, other.endDate, locale)) : m.errors.tripOverlapAny;
}

/**
 * A data-layer error's message in the user's language, matched by the error's
 * name. The classes keep their English messages (logs and tests); anything not
 * listed above keeps its own message.
 */
export function localizeError(e: Error, i18n: I18n): string {
  const plain = PLAIN.get(e.name);
  if (plain) return i18n.m.errors[plain];
  return DETAILED.get(e.name)?.(e, i18n) ?? e.message;
}
