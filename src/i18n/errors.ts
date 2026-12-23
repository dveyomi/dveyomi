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

/**
 * A data-layer error's message in the user's language, matched by the error's
 * name. The classes keep their English messages (logs and tests); anything not
 * listed here keeps its own message.
 */
export function localizeError(e: Error, { m, fmt, locale }: I18n): string {
  const d = e as Error & Details;
  const x = m.errors;
  switch (e.name) {
    case "NameTakenError":
      return d.takenName ? x.categoryTaken(d.takenName) : x.categoryTakenAny;
    case "CategoryInUseError":
      return x.categoryInUse;
    case "SavingsMovedError":
      return x.savingsMoved;
    case "NoBudgetError":
      return x.noBudget;
    case "BudgetChangedError":
      return x.budgetChanged;
    case "FeedbackLimitError": {
      const n = /\d+/.exec(e.message);
      return n ? x.feedbackLimit(Number(n[0])) : e.message;
    }
    case "SavingsAlreadyMovedError":
      return x.savingsAlreadyMoved;
    case "SplitTotalError":
      return x.splitTotal;
    case "FundNotFoundError":
      return x.fundNotFound;
    case "FundNameTakenError":
      return d.takenName ? x.fundTaken(d.takenName) : x.fundTakenAny;
    case "DebtNotFoundError":
      return x.debtNotFound;
    case "DebtNameTakenError":
      return d.takenName ? x.debtTaken(d.takenName) : x.debtTakenAny;
    case "InsufficientFundsError":
      return x.insufficientFunds;
    case "FundShortError":
      return x.fundShort(d.fundName ?? "", fmt.money(Math.max(0, d.balancePence ?? 0)));
    case "SameFundError":
      return x.sameFund;
    case "FundChangeGoneError":
      return x.fundChangeGone;
    case "FundNotEmptyError":
      return x.fundNotEmpty;
    case "FundInUseError":
      return x.fundInUse;
    case "ImportBatchNotFoundError":
      return x.importNotFound;
    case "AlreadyOnboardedError":
      return x.alreadyOnboarded;
    case "RuleNotFoundError":
      return x.ruleNotFound;
    case "RecurringChangedError":
      return x.recurringChanged;
    case "NotRecurringError":
      return x.notRecurring;
    case "AlreadyReviewedError":
      return x.alreadyReviewed;
    case "PeriodNotEndedError":
      return x.periodNotEnded;
    case "ReviewNotFoundError":
      return x.reviewNotFound;
    case "OverspendChoiceError":
      return x.overspendChoice;
    case "LeftoverChangedError":
      return d.overspendStart ? x.overspendChanged(fmt.month(d.overspendStart.slice(0, 7))) : x.leftoverChanged;
    case "RaiseRefusedError":
      return x.raiseRefused;
    case "SplitChoiceError":
      return x.splitChoice;
    case "UndoRefusedError":
      return x.undoRefused;
    case "MissingReferenceError":
      return x.missingReference;
    case "PaymentNotMatchedError":
      return x.paymentNotMatched;
    case "ExpenseUndoRefusedError":
      return x.expenseUndoRefused;
    case "TransactionNotFoundError":
      return x.transactionNotFound;
    case "DuplicateOccurrenceError":
      return x.duplicateOccurrence;
    case "TripOverlapError":
      return d.other ? x.tripOverlap(d.other.name, formatTripRange(d.other.startDate, d.other.endDate, locale)) : x.tripOverlapAny;
    case "StopOverlapError":
      return x.stopOverlap(d.place ?? "");
    case "TripNotFoundError":
      return x.tripNotFound;
    case "TripCostLinkedError":
      return x.tripCostLinked;
    case "NotEnoughCashError":
      return x.notEnoughCash(formatLocal(d.left ?? 0, d.currency ?? "GBP", locale));
    case "WithdrawalUsedError":
      return x.withdrawalUsed;
    case "WithdrawalNotFoundError":
      return x.withdrawalNotFound;
    case "NoCashLeftError":
      return x.noCashLeft;
    case "TripNotCurrentError":
      return x.tripNotCurrent;
    default:
      return e.message;
  }
}
