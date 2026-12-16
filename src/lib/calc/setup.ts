/** Budget setup figures: how the income divides before any spending. */

export type PlannedAllocation = { kind: "need" | "want"; amountPence: number };

export type AllocationTotals = {
  /** Income minus savings: what the allocations divide. */
  poolPence: number;
  needsPence: number;
  wantsPence: number;
  allocatedPence: number;
  /** Pool (with money moved in from savings) not yet given to a category; 0 when over. */
  unallocatedPence: number;
  /** How far allocations exceed the pool (with money moved in from savings); 0 when not over. */
  overAllocatedPence: number;
};

export function allocationTotals(
  incomePence: number,
  savingsPence: number,
  allocations: PlannedAllocation[],
  /**
   * Money moved into this budget from savings (carry_adjustments 'from_fund': a D13 cover or the
   * Saving tab's move to spending). A cover raises the over categories' allocations by it, so the
   * categories may hold it too; it is not part of `poolPence`, which stays income − savings.
   */
  fromFundPence = 0,
): AllocationTotals {
  const poolPence = incomePence - savingsPence;
  const canHoldPence = poolPence + fromFundPence;
  let needsPence = 0;
  let wantsPence = 0;
  for (const a of allocations) {
    if (a.kind === "need") needsPence += a.amountPence;
    else wantsPence += a.amountPence;
  }
  const allocatedPence = needsPence + wantsPence;
  return {
    poolPence,
    needsPence,
    wantsPence,
    allocatedPence,
    unallocatedPence: Math.max(0, canHoldPence - allocatedPence),
    overAllocatedPence: Math.max(0, allocatedPence - canHoldPence),
  };
}

/** What is left of `totalPence` after the parts: positive = still to split, negative = parts exceed it. */
export function splitRemainder(totalPence: number, partsPence: number[]): number {
  return partsPence.reduce((left, part) => left - part, totalPence);
}
