/**
 * Errors more than one data module throws, kept apart so those modules don't import each other
 * (transactions and cash, trips and transactions). Each module still re-exports the ones it throws.
 */

/** The category or fund isn't one of the user's (or no longer exists). */
export class MissingReferenceError extends Error {
  constructor() {
    super("That category, fund or trip no longer exists. Reload and try again.");
    this.name = "MissingReferenceError";
  }
}

/** The expense isn't one of the user's (or has been deleted). */
export class TransactionNotFoundError extends Error {
  constructor() {
    super("This expense no longer exists. It may have been deleted in another tab.");
    this.name = "TransactionNotFoundError";
  }
}

/** A cash expense needs more cash than the pot holds. */
export class NotEnoughCashError extends Error {
  constructor(
    readonly left: number,
    readonly currency: string,
  ) {
    super(`Not enough cash: ${left} hundredths of ${currency} left.`);
    this.name = "NotEnoughCashError";
  }
}
