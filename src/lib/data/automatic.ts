/**
 * Where a payment of a recurring rule came from (transactions.source, free text): the app added it on its
 * due day, or the person added it early with "Add it now". A manual expense later linked to a rule keeps
 * "manual".
 */
export const SOURCE_DUE_DAY = "recurring";
export const SOURCE_ADDED_EARLY = "recurring_early";

/** Made by a recurring rule (due day or added early), not typed in or imported. */
export function fromRecurringRule(source: string): boolean {
  return source === SOURCE_DUE_DAY || source === SOURCE_ADDED_EARLY;
}

/**
 * Added by the app on its due day (R38a): it reads "Automatic". A payment added early is an ordinary expense.
 * (Payments added early before 17 Dec were saved as "recurring", so they still read Automatic.)
 */
export function isAutomatic(t: { recurring_rule_id: string | null; source: string }): boolean {
  return t.recurring_rule_id !== null && t.source === SOURCE_DUE_DAY;
}
