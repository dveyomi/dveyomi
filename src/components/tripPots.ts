// Shared by the server page and its tests: no "use client" here, so the page can call it (F6).
/** The trips whose pots F6 fills: those still to come, soonest first (the trip being spent is said on Saving). */
export function tripPotsToFill<T extends { startDate: string; fundId: string | null }>(trips: T[], today: string): T[] {
  return trips.filter((t) => t.fundId !== null && t.startDate > today).sort((a, b) => a.startDate.localeCompare(b.startDate));
}
