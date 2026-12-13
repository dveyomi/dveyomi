# Step 1: Expenses header, calendar, recurring payments — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show what is still due where you already look (calendar, Coming up, Budget card), give recurring payments one clear screen, and replace the Expenses header icons with one labelled Trips button.

**Architecture:** A pure calc function lists the recurring payments due in a date range from the existing rules (no database change). A data loader feeds it to the Expenses and Budget screens and to a rebuilt Recurring payments screen. Two small server actions add "Add it now" and "Skip this month" on top of the existing skip logic.

**Tech Stack:** Next.js (App Router, this repo's version: read `node_modules/next/dist/docs/` before touching routing), React, Tailwind tokens from `src/design/tokens.css`, Supabase, Vitest + Testing Library, Playwright layout check.

**Spec:** `docs/superpowers/specs/2026-12-13-step1-expenses-calendar-recurring-design.md` (approved 13 Dec, with the "!" = "added, not checked" and Cash-on-Trips calls).

## Global Constraints

- No database migration.
- Follow `docs/design-system-rules.md`: shared components only, dividers only between rows, empty states centred, 44px tap targets, one-line labels stay on one line, design notes never built.
- Recurring wording is exactly "Left to pay" and "Paid". Day lines are "Due Tue 15 Dec · every month"; paid lines "Paid Tue 1 Dec ✓".
- Every new string goes into `src/i18n/messages/en-GB.ts` and `src/i18n/messages/zh-TW.ts` (the i18n test fails otherwise).
- Money in pence (integers). Dates are `IsoDate` strings in the user's time zone via `getToday()`.
- Commits end with the session's Co-Authored-By and Claude-Session lines.

## Review Focus

1. A weekly or fortnightly payment falls due several times in one budget: each occurrence is listed and summed (Task 1 test `lists every weekly occurrence`).
2. A price change mid-budget: each occurrence uses the price on its own date, via `amountOn` (Task 1 test `uses the price on each date`).
3. Today's occurrence already added by the hourly job must not also appear as left to pay (Task 1 test `leaves out occurrences already logged`).
4. Paused, skipped and ended payments are not left to pay (Task 1 tests `skips paused`, `skips skipped dates`, `stops at end date`).
5. A budget that starts mid-month (start day 24) and crosses the new year: "Next budget · from 24 Dec" uses the next period from `periodFor`, not the calendar month (Task 2 test `next budget uses the next period`).

---

### Task 1: List what is due (calc)

**Files:**
- Create: `src/lib/calc/upcoming.ts`
- Modify: `src/lib/calc/index.ts` (export it)
- Test: `src/lib/calc/upcoming.test.ts`

**Interfaces:**
- Consumes: `Rule`, `Price`, `dueOccurrences(rule, from, to)`, `amountOn(prices, date)` from `src/lib/calc/recurring.ts`.
- Produces:
  ```ts
  export type DueRule = { id: string; name: string; categoryId: string; frequency: Frequency; rule: Rule; prices: Price[] };
  export type DueItem = { ruleId: string; name: string; categoryId: string; frequency: Frequency; date: IsoDate; pence: number };
  export function dueBetween(rules: DueRule[], from: IsoDate, to: IsoDate, logged: ReadonlySet<string>): DueItem[]; // sorted by date, then name; key `${ruleId}|${date}` in logged = already added
  export function leftToPay(items: DueItem[]): { totalPence: number; count: number; lastDate: IsoDate | null };
  export function dueByDay(items: DueItem[]): Map<IsoDate, number>;
  ```

- [ ] **Step 1: Write the failing tests** in `upcoming.test.ts`, budget 24 Nov – 23 Dec 2026, today 13 Dec, monthly rules Spotify (anchor 2026-01-15, 1199), Gym (2026-01-18, 3500), Netflix (2026-01-20, 1099), Phone (2026-01-22, 2500), Clearpay (2026-10-23, 4000, end 2027-01-23):
  - `dueBetween(rules, "2026-12-13", "2026-12-23", new Set())` gives dates 15, 18, 20, 22, 23 Dec in that order; `leftToPay` gives `{ totalPence: 12298, count: 5, lastDate: "2026-12-23" }`.
  - `lists every weekly occurrence`: weekly 500 anchored 2026-12-01 between 13 and 23 Dec gives 15 and 22 Dec, total 1000.
  - `uses the price on each date`: prices `[{effectiveFrom:"2026-01-01",amountPence:1099},{effectiveFrom:"2026-12-19",amountPence:1299}]` on Netflix gives 1299 on 20 Dec.
  - `leaves out occurrences already logged`: logged `new Set(["spotify|2026-12-15"])` drops Spotify.
  - `skips paused` (pausedUntil 2026-12-31), `skips skipped dates` (skippedDates ["2026-12-18"]), `stops at end date` (end 2026-12-21 drops 22 and 23).
  - `dueByDay` sums two items on one day.
  - `leftToPay([])` is `{ totalPence: 0, count: 0, lastDate: null }`.
- [ ] **Step 2: Run** `npx vitest run src/lib/calc/upcoming.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** in `upcoming.ts` using `dueOccurrences` (it already honours pause, skips and end) and `amountOn`.
- [ ] **Step 4: Run** the same command. Expected: all pass.
- [ ] **Step 5: Commit** "Calc: list recurring payments due in a range".

### Task 2: Load upcoming payments (data)

**Files:**
- Modify: `src/lib/data/recurring.ts`
- Test: `src/lib/data/recurring.test.ts` (unit, mocked client, following the file's existing pattern)

**Interfaces:**
- Consumes: Task 1; existing `loadRecurringView`, `periodFor` (via the profile's `budget_start_day`).
- Produces:
  ```ts
  export type PaidItem = { ruleId: string; name: string; categoryId: string; date: IsoDate; pence: number };
  export type UpcomingView = {
    period: Period;          // the budget containing today
    nextPeriod: Period;      // the one after it
    due: DueItem[];          // today .. period.end, not yet logged
    next: DueItem[];         // nextPeriod.start .. nextPeriod.end
    paid: PaidItem[];        // recurring transactions dated period.start .. today
    hasRules: boolean;       // any rule that has not ended
  };
  export async function loadUpcoming(supabase: Db, today: IsoDate): Promise<UpcomingView>;
  ```
  Also add `categoryKind: Kind` to `RecurringItem` (read from the joined category) for "Needs / Wants" on the All list.
- [ ] **Step 1: Failing tests:** `loadUpcoming` returns the five December items from Task 1's fixtures, `paid` holds Rent 1 Dec 95000, logged occurrences (transactions with `recurring_rule_id` and that date) are left out of `due`, and `next budget uses the next period` (start day 24, today 2026-12-13 gives `nextPeriod` 2026-12-24 to 2027-01-23).
- [ ] **Step 2: Run** `npx vitest run src/lib/data/recurring.test.ts`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** with one query for rules + prices (reuse `loadRecurringView`'s) and one for this period's recurring transactions.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** "Data: load what is due and paid this budget".

### Task 3: Add it now and Skip this month (actions)

**Files:**
- Modify: `src/lib/data/recurring.ts`, `src/app/(app)/expenses/recurring/actions.ts`
- Test: `src/app/(app)/expenses/recurring/actions.test.ts`, `src/lib/data/recurring.db.test.ts` (db test, local Supabase)

**Interfaces:**
- Produces:
  ```ts
  export async function skipDate(supabase: Db, ruleId: string, date: IsoDate): Promise<void>;           // appends to skipped_dates; RuleNotFoundError if missing
  export async function addEarly(supabase: Db, ruleId: string, date: IsoDate, today: IsoDate): Promise<string>; // inserts the expense dated today at amountOn(date), linked to the rule, then skipDate(date); returns txn id
  export async function skipDateAction(id: unknown, date: unknown): Promise<RecurringActionResult>;
  export async function addEarlyAction(id: unknown, date: unknown): Promise<RecurringActionResult>;
  ```
  Both actions validate a uuid and an IsoDate, refuse a date before today ("That date has passed."), and revalidate `/expenses`, `/budget` and `/expenses/recurring`.
- [ ] **Step 1: Failing tests:** action input validation (bad id, bad date, past date) in `actions.test.ts`; in the db test, `addEarly` leaves one expense dated today at the rule's price and the date in `skipped_dates`, so `dueBetween` no longer lists it; `skipDate` twice keeps one entry.
- [ ] **Step 2: Run** `npx vitest run "src/app/(app)/expenses/recurring/actions.test.ts"` and `npm run test:db -- src/lib/data/recurring.db.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run both.** Expected: PASS.
- [ ] **Step 5: Commit** "Recurring: add a payment early or skip one date".

### Task 4: Words (both languages)

**Files:** `src/i18n/messages/en-GB.ts`, `src/i18n/messages/zh-TW.ts`. Test: the existing `src/i18n/messages.test.ts` (key parity).

Add under `recurring` (or the nearest existing section), exact English:
`leftToPay: "Left to pay"`, `paid: "Paid"`, `leftToPayBy: (amount, date) => \`${amount} left to pay by ${date}\``, `dueLine: (date, every) => \`Due ${date} · ${every}\``, `paidLine: (date) => \`Paid ${date} ✓\``, `comingUp: "Coming up"`, `allRecurring: "All recurring payments"`, `leftCount: (n, amount) => \`${n} left to pay · ${amount}\``, `addItNow: "Add it now"`, `skipThisMonth: "Skip this month"`, `dueHeading: (date) => \`${date} · Due\``, `nothingComing: "Nothing coming up yet"`, `nothingComingBody: "Add rent, bills and subscriptions and they'll show here before they're due."`, `addRecurring: "Add a recurring payment"`, `addBills: "Add your bills and subscriptions"`, `payments: (n) => n === 1 ? "1 payment" : \`${n} payments\``, `thisBudget: (range) => \`This budget · ${range}\``, `leftToPayHeading: (date) => \`Left to pay · by ${date}\``, `nextBudget: (date) => \`Next budget · from ${date}\``, `upcoming: "Upcoming"`, `all: "All"`, `everyMonth: "Every month"`, `payingOff: "Paying off"`, `everyYear: "Every year"`, `paused: "Paused"`, `instalmentsLeft: (left, total) => \`${left} of ${total} left\``, `firstTitle: "Add what you pay regularly"`, `firstBody: "They'll show on the calendar before they're due, and your budget keeps money aside for them."`, `suggestions: ["Rent","Phone","Council tax","Energy","Netflix","Spotify","Gym","Insurance"]`; under `overview`: `dayOf: (n, total) => \`Day ${n} of ${total}\``, `freshTitle: "A fresh budget starts today"`, `freshBody: "Everything you add shows up on its day. Your first expense will appear here."`, `addAnExpense: "Add an expense"`, `importFromFile: "Import from a file"`.
zh-TW: write natural Traditional Chinese, matching the existing tone (待付 for "Left to pay", 已付 for "Paid").

- [ ] **Step 1:** add the English keys only. **Step 2:** run `npx vitest run src/i18n` — Expected: FAIL on parity. **Step 3:** add zh-TW. **Step 4:** run — PASS. **Step 5:** commit "Words for what is due".

### Task 5: Calendar shows what is due

**Files:**
- Modify: `src/components/Calendar.tsx`
- Test: `src/components/calendar.test.tsx` (create if absent, else the existing calendar test)

**Interfaces:**
- Calendar gets two optional props: `due?: Map<IsoDate, number>` (from `dueByDay`) and `unchecked?: ReadonlySet<IsoDate>` (days with an unchecked recurring expense).
- [ ] **Step 1: Failing tests:**
  - a day after today in `due` renders the amount inside an element with `data-due="true"` and a dashed border class, and its label says "£35.00 due";
  - a day with a negative total renders `+£20` with `text-positive-fg` (never a minus);
  - a day in `unchecked` renders `!` with `text-warning-fg` and its label says "not checked yet";
  - a total of 123456 pence on phone renders "£1.2k" (existing `moneyShort`; keep).
- [ ] **Step 2: Run** `npx vitest run src/components/calendar.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Due and spent never show together on a future day (future days have no spending).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** "Calendar: days ahead show what is due".

### Task 6: Expenses screen: left to pay, Coming up, days ahead, header

**Files:**
- Create: `src/components/ComingUp.tsx`, `src/components/DueDay.tsx`
- Modify: `src/components/ExpensesOverview.tsx`, `src/app/(app)/expenses/ExpensesContent.tsx`, `src/app/(app)/expenses/page.tsx`, `src/app/(app)/expenses/trips/page.tsx`, `src/components/Nav.tsx`
- Test: `src/components/expenses.test.tsx` (existing overview tests), `src/components/nav.test.tsx`

**Interfaces:**
- Consumes: Tasks 1–5. `ExpensesOverview` gets `upcoming?: UpcomingView` (loaded in `ExpensesContent` alongside the rest; only shown when the window shown is the budget containing today).
- `ComingUp({ items, totalPence, hasRules }: { items: DueItem[]; totalPence: number; hasRules: boolean })`: a card titled "Coming up" with the total on the right, one row per item (category icon, name, `dueLine`, amount), last row a link to `/expenses/recurring` with `allRecurring` and `leftCount`. With `hasRules` false, the centred empty state (`nothingComing`, body, button `addRecurring` linking to `/expenses/recurring/new` or the existing add route).
- `DueDay({ day, items }: { day: IsoDate; items: DueItem[] })`: heading `dueHeading`, rows, then two buttons `addItNow` (primary) and `skipThisMonth` (secondary) calling Task 3's actions for each item (one item per day is the common case; with several, the buttons sit on each row).
- [ ] **Step 1: Failing tests:**
  - header: only one link named "Trips" (no Cash, Recurring or Import links on `/expenses`); the Trips page has a "Cash" link to `/expenses/cash`;
  - the + menu lists "Import from a file" linking to `/settings/import` after "Add by voice";
  - under the total: "£122.98 left to pay by 23 Dec" when items exist; "Day 1 of 31" on the first day of a budget; nothing when neither applies;
  - Coming up lists five rows and the "All recurring payments · 5 left to pay · £122.98" link; empty state when `hasRules` is false; no divider under the last row (the list container uses the between-rows rule);
  - tapping 18 Dec (future, due) shows "Fri 18 Dec · Due", Gym, and both buttons; tapping a past day still shows that day's expenses with "Show recent";
  - on day 1 with no expenses, Recent shows "A fresh budget starts today", its body and "Add an expense".
- [ ] **Step 2: Run** `npx vitest run src/components/expenses.test.tsx src/components/nav.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** "Expenses: left to pay, Coming up, days ahead, one Trips button".

### Task 7: Budget card row

**Files:**
- Modify: `src/components/BudgetSummaryCard.tsx`, `src/components/BudgetOverview.tsx`, `src/app/(app)/budget/BudgetContent.tsx`
- Test: `src/components/budget.test.tsx`, `src/app/(app)/budget/BudgetContent.test.tsx`

**Interfaces:**
- `BudgetSummaryCard` gets `upcoming?: { totalPence: number; count: number; lastDate: IsoDate | null; hasRules: boolean }` and renders a final row inside the card, linking to `/expenses/recurring`: "£122.98 left to pay by 23 Dec" with "5 payments" on the right; with `hasRules` false, "Add your bills and subscriptions"; with rules but nothing left, no row.
- [ ] Steps 1–5 as above (tests: the three cases, the link target, 44px row). Commit "Budget: left to pay links to recurring payments".

### Task 8: Recurring payments screen

**Files:**
- Create: `src/components/RecurringScreen.tsx`
- Modify: `src/app/(app)/expenses/recurring/RecurringContent.tsx`, `src/components/RecurringList.tsx` (keep its row actions: change amount, pause, skip next, end; restyle into the All groups)
- Test: `src/components/recurring.test.tsx`

**Interfaces:**
- `RecurringScreen({ upcoming, rules, today }: { upcoming: UpcomingView; rules: RecurringItem[]; today: IsoDate })` with `SegmentedTabs` Upcoming | All (Upcoming first, kept in `?tab=all`).
- Upcoming: summary card (`thisBudget(range)`, `leftToPay` + amount, divider, `paid` + amount), then sections `leftToPayHeading(lastDate)`, `nextBudget(nextPeriod.start)`, `paid` with rows as on board RecList.
- All: groups `everyMonth` (monthly, no end date), `payingOff` (any rule with an end date, sub "`instalmentsLeft`"), `everyYear` (annually), weekly/fortnightly/quarterly under their own existing frequency labels, `paused` last; each row "18th · Wants" (day of month + category kind); footer total "£1,072.98 a month · £95 a year" (monthly-equivalent sums: weekly ×52/12, fortnightly ×26/12, quarterly /3).
- No rules: first-visit empty state (`firstTitle`, `firstBody`, eight suggestion chips linking to the add form with `?name=` prefilled, button `addRecurring`).
- [ ] **Step 1: Failing tests:** the tab switch; Upcoming summary amounts 12298 / 95000 and the three section headings; All groups and the monthly-equivalent footer for the board's rules (Rent 95000, Gym 3500, Phone 2500, Spotify 1199, Netflix 1099 monthly; Clearpay 4000 ending; Prime 9500 annually) giving "£1,072.98 a month · £95 a year" — note the board counts Clearpay under Paying off, not in the monthly total; paused Disney+ at the bottom; first-visit chips link with `name=Council%20tax`.
- [ ] Steps 2–5. Commit "Recurring payments: Upcoming and All".

### Task 9: Match the boards, then verify everything

**Files:** `e2e/layout.spec.ts` (existing layout check; add the Recurring screen and the Expenses day-ahead state), plus any fixes found.

- [ ] **Step 1:** Seed the local database (existing e2e seeding) with the board's payments and run the app. Screenshot at 390px and 1280px, light and dark: Expenses (CalD1), past day (CalD3), day ahead (CalD2), first day (CalE2), no recurring (Rec1e), Budget (Rec1b, Rec1f), Recurring Upcoming (RecList), All (RecAll), first visit (RecEmpty), header (T1a). Put each next to its board and fix every difference in spacing, size, colour and wording. Record each fix as a ledger ruling if it departs from the plan.
- [ ] **Step 2:** Add the new screens to `e2e/layout.spec.ts`; run `npx playwright test e2e/layout.spec.ts --trace off`. Expected: PASS (no text leaves its card, no horizontal scroll).
- [ ] **Step 3:** Run `npx vitest run`, `npx tsc --noEmit`, `npx eslint src`, `npm run build`. Expected: all clean.
- [ ] **Step 4:** Any mistake fixed here becomes a rule in `docs/design-system-rules.md` (and a test if it can be checked).
- [ ] **Step 5:** Commit "Step 1: match the boards", push, open the pull request with the preview link and the before/after screenshots.
