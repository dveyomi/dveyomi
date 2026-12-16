/** Budget setup figures: how the income divides before any spending. */

export type PlannedAllocation = { kind: "need" | "want"; amountPence: number };

export type AllocationTotals = {
  /** Income minus savings: what the allocations divide. */
  poolPence: number;
  needsPence: number;
  wantsPence: number;
  allocatedPence: number;
  /** Spending money (pool + carry) not yet given to a category; 0 when over. */
  unallocatedPence: number;
  /** How far allocations exceed the spending money (pool + carry); 0 when not over. */
  overAllocatedPence: number;
};

export function allocationTotals(
  incomePence: number,
  savingsPence: number,
  allocations: PlannedAllocation[],
  /**
   * The budget's whole carry, signed (unassigned_carry_pence plus a leftover still waiting for its
   * review): the last budget's leftover and money moved in from savings. D8 gives it a job like the
   * pool, so the categories may hold it too (spending money = income − savings + leftover + from
   * savings, BudgetPlan). It is not part of `poolPence`, which stays income − savings. Onboarding
   * has no carry.
   */
  carryPence = 0,
): AllocationTotals {
  const poolPence = incomePence - savingsPence;
  const canHoldPence = poolPence + carryPence;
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
