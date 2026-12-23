// Which audit account (and, rarely, which test-clock day) shows each board. `npm run boards:compare` reads
// this to sign in as the right account for every board; e2e/audit/seed.ts seeds the accounts and
// e2e/audit/shots.ts keeps each board's path and the steps that put the page in its state.
// src/design/coverage.test.ts fails when a NEW or redesigned board in docs/design/inventory.md has no shot,
// no scenario, or a gap in a flow that is already built. Plain data only: the unit tests import it.

/** The named audit accounts (seeded by e2e/audit/seed.ts; the list is logged in docs/design/decisions-for-david.md). */
export const accounts = {
  "signed-out": "no account: the signed-out screens",
  "new-user": "signed up, setup not started: paid on the 24th (the boards' payday), no budget",
  "skipped-setup": "setup finished today, every optional step skipped: the seven categories, no fund, nothing added since",
  "no-categories": "skipped-setup, then every category removed",
  "mid-budget": "the boards' sample user: day 20 of the budget, day 10 of the Taiwan trip",
  "ended-budget": "payday: the last budget ended yesterday with £373.83 left over, not reviewed",
  "reviewed-budget": "ended-budget with its £373.83 carried into the new budget",
  "over-budget": "Eating out & Socialising £84.20 over, Grocery and Transport with a little left, £1,900 in savings",
  "trip-ended": "mid-budget, but Taiwan ended yesterday with £158.20 of its money and NT$415 cash left",
  "repeat-payer": "skipped-setup, plus Netflix £10.99 paid by hand three months running: Expenses asks if it repeats",
  "grid-edges": "mid-budget, plus a £1.2k day and an unchecked Gym payment the day before Taiwan (B4)",
  "auto-added": "mid-budget, plus Spotify £11.99 added by the app on its due day, today (B1q, B10q)",
  "category-over": "mid-budget, plus £33.90 on Eating out & Socialising today: £12.40 over, the budget not (D1o)",
  "part-cover": "over-budget with no savings: only £13.60 to cover £84.20 with (D13p)",
  "nothing-to-cover": "the whole budget £84.20 over, every category spent and no savings (D10n)",
  "starts-short": "reviewed-budget, but the last budget went £84.20 over and it came off this one (ST1c–ST1e)",
  "saved-last-budget": "reviewed-budget, but £50 went to Emergency savings from the last budget's spending money (D8s)",
  "nothing-entered": "a budget starting today with no income and no categories (D8z)",
  "moved-payday": "paid on a Sunday's date, moved to the Friday before: day 1 of that budget, on the test clock (D8m)",
  "trip-shapes": "skipped-setup, plus four finished trips of 181, 91, 10 and 2 days (H5) and NT$200 cash logged today outside any trip (H3-4)",
  "trip-stops": "skipped-setup, plus Thailand on day 9 of 28 with three stops, its only trip (H3-16 – H3-18, H4-9)",
  "trip-long": "skipped-setup, plus Southeast Asia on day 56 of 91 with no budget (H5-3)",
  "trip-tracking": "skipped-setup, plus Taiwan on day 10 of 43 with no budget and the boards' £312.40 spent (H3-5n)",
  "trip-coming": "skipped-setup, plus Lisbon (no budget) and Japan (behind, flights paid and linked) coming up, and Taiwan on its first day (H2, FX3, H3-19)",
  "trip-low": "trip-ended with £525.86 more spent on day 20: £140 left on day 30, on the test clock (H3-9)",
  "trip-over": "trip-ended with £244.60 more spent on day 35: £86.40 over (H4-4; H3-10 on its last day, on the test clock)",
  "trip-answered": "trip-ended with its money moved to Emergency savings and its cash kept (H4-3c, H4-5b)",
} as const;

export type AccountName = keyof typeof accounts;

export type Scenario = {
  account: AccountName;
  /**
   * The test clock: the app's today this many days from the real today (a `test-today` cookie, read only
   * when the Playwright web server sets E2E_TEST_CLOCK; see src/lib/clock.ts). Omitted: the real today.
   * The seeds' dates are offsets from the real today, so a clock moves the app through the account's data.
   * Never for a board whose steps write through a function that checks today (they refuse a day away).
   */
  clock?: number;
};

/**
 * Flows whose task has rebuilt their screens: a NEW or redesigned board of these may not be a gap.
 * Each flow task adds its letter; Task 14 checks every flow is here.
 */
export const builtFlows: string[] = ["A", "B", "C", "CT", "D", "E", "F", "G", "H1", "H2", "H3", "H4", "H5", "I"];

/** Boards built ahead of their flow's task (by the task named), held to the same rule as a built flow. */
export const builtBoards: Record<string, string> = {};

/**
 * Boards of a built flow that a later task builds (the 21 Dec snapshot added them after their flow's
 * task ran): reported as not built yet, each with the task the catch-up plan gives it
 * (docs/superpowers/plans/2026-12-21-catch-up.md). One comes off this list when its screen can be reached.
 */
export const laterBoards: Record<string, string> = {
  // Waiting on David: how a budget starts today or on another day (R123; decisions-for-david.md, Task 8c).
  D8d: "Task 8c",
};

/** How far back the Friday on or before today is (0 on a Friday), for D8m's test clock. Plain arithmetic. */
function daysToLastFriday(): number {
  const day = new Date().getUTCDay();
  return -((day + 2) % 7);
}

const on = (account: AccountName, boards: string[], extra: Omit<Scenario, "account"> = {}): Record<string, Scenario> =>
  Object.fromEntries(boards.map((b) => [b, { account, ...extra }]));

export const scenarios: Record<string, Scenario> = {
  ...on("signed-out", ["A1", "A1a"]),
  // Before setup: the setup steps, and Expenses and Budget after "Set up later" (A5, A6).
  ...on("new-user", ["A1b", "A2", "A2p", "A2a", "A3", "A3b", "A7", "A5", "A6"]),
  // Empty states: a set-up budget with nothing in it yet.
  ...on("skipped-setup", ["A4", "B11", "B12", "D12", "E3", "E4", "E5", "F7", "G6", "H1-1"]),
  ...on("no-categories", ["D11", "D8e"]),
  ...on("ended-budget", ["D1b", "D9", "D9s", "D9d"]),
  ...on("reviewed-budget", ["D9c", "D9r", "D8", "D1c", "D8b", "D8d"]),
  ...on("over-budget", ["D10", "D13"]),
  ...on("category-over", ["D1o", "D2o", "D13o", "D1m"]),
  ...on("part-cover", ["D13p"]),
  ...on("nothing-to-cover", ["D10n"]),
  ...on("starts-short", ["ST1c", "ST1d", "ST1e"]),
  ...on("saved-last-budget", ["D8s"]),
  ...on("nothing-entered", ["D8z"]),
  // Its first day is the Friday before a Sunday payday, on or before today (e2e/audit/seed.ts lastFriday).
  ...on("moved-payday", ["D8m"], { clock: daysToLastFriday() }),
  ...on("repeat-payer", ["E6", "E6y", "E6n"]),
  ...on("grid-edges", ["B4"]),
  ...on("auto-added", ["B1q", "B10q"]),
  // C2n: two days before Netflix's due day (mid-budget's, 7 days on), so a Netflix typed today matches it.
  // Nothing is saved, so the clock never meets a function that checks today.
  ...on("mid-budget", ["C2n"], { clock: 5 }),
  // Add at home (C1–C10) and by voice at home (C11–C17): two days before Taiwan, so today and yesterday are
  // days at home. C9's save goes through save_expense, which doesn't check today.
  ...on("mid-budget", ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11", "C12", "C13", "C14", "C17"], { clock: -11 }),
  ...on("trip-ended", ["H4-2", "H4-3", "H4-8"]),
  ...on("trip-answered", ["H4-3c", "H4-5b"]),
  ...on("trip-over", ["H4-4"]),
  // Taiwan ended yesterday (day 43): a day back is its last day, fourteen is day 30. Nothing is saved.
  ...on("trip-over", ["H3-10"], { clock: -1 }),
  ...on("trip-low", ["H3-9"], { clock: -14 }),
  ...on("trip-shapes", ["H5-1", "H5-2", "H5-4", "H5-5", "H5-6", "H3-4"]),
  ...on("trip-stops", ["H3-16", "H3-17", "H3-18", "H4-9"]),
  ...on("trip-long", ["H5-3"]),
  ...on("trip-tracking", ["H3-5n"]),
  ...on("trip-coming", ["H2-1", "H2-3", "FX3", "H3-7", "H3-8", "H3-19"]),
  ...on("mid-budget", [
    // B · Expenses
    "B1", "B2", "B3", "B5", "B6", "B8", "B9", "B10", "B13", "B1s", "FX4", "FX4s", "B1d", "B7e", "B7f", "B7g", "MX7",
    // C · Add, and CT · Add on a trip
    "C10b", "C16", "C10s",
    "CT1", "CT2", "CT2j", "CT4", "CT5", "CT6", "CT11", "CT12", "CT13", "CT14",
    // D · Budget
    "D1", "D1t", "D1i", "D2", "D3", "D3e", "D4", "D5", "D6", "D7", "D1w", "D1r",
    // E · Recurring
    "E1", "E2", "E7", "E8",
    // F · Saving and G · Debts
    "F1", "F2", "F3", "F4", "F6", "F6b", "FA1", "FA2", "G1", "G2", "G3", "G4", "G5",
    // H · Trips
    "H1-2", "H1-3", "H1-4", "H1-5", "H1-6", "H1-7", "H1-8", "H1-9", "H1-10", "H1-11", "H1-12", "H1-13",
    "H2-2", "H2-4",
    "H3-1", "H3-2", "H3-3", "H3-5", "H3-6",
    "H3-11", "H3-11b", "H3-11s", "H3-12", "H3-13", "H3-14", "H3-15",
    "H4-1", "H4-5", "H4-6", "H4-6b", "H4-7", "H4-10", "H4-10b",
    // I · Settings, the skeletons and the shared sheets
    "I1", "I2", "I3", "I4", "I5", "I6", "I8", "I6s", "I9", "I3d", "SL1", "SL2", "SL3", "PK1", "PK2",
  ]),
};

/** The scenario for a board: screens with no board of their own (shots.ts noBoard) use mid-budget. */
export function scenarioFor(board: string): Scenario {
  return board ? scenarios[board] : { account: "mid-budget" };
}
