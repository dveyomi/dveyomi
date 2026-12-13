# Expenses screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** One period picker, phone tabs / desktop single view, an inline day list under the calendar, and an All expenses page.

**Architecture:** New reusable components `PeriodPicker` and `DayExpenses`; `ExpensesOverview` composes them; `DaySheet` is removed (its logic moves into `DayExpenses`); a new route `/expenses/all`.

**Tech Stack:** Next.js 16, React, Tailwind v4, Vitest + Testing Library.

**Spec:** docs/superpowers/specs/2026-12-12-expenses-screen-design.md

## Global Constraints
- Tokens only (tokens.test.ts); 44px tap targets; every string in en-GB and zh-TW.
- `expensesHref({ range, month, view })` stays the one URL builder for /expenses.

## Review Focus
- A day with exactly 7 expenses shows all 7 and no "Show more"; 8 shows 6 + "Show 2 more".
- Deleting the last expense of a selected day leaves the empty-day message and the add row, focus on the add row.
- Changing period (picker or arrows) clears the selected day.
- Keyboard: the picker sheet traps focus and returns it to the button on close (BottomSheet does this).
- zh-TW: "Show N more", "Add expense on …" and "Nothing spent on …" are translated.

---

### Task 1: PeriodPicker
**Files:** Create `src/components/PeriodPicker.tsx`; modify `ExpensesOverview.tsx`, messages; test `src/components/expenses.test.tsx` (or the existing Expenses test file).
**Interfaces:** `PeriodPicker({ title, prevHref, nextHref, prevLabel, nextLabel, options }: { title: string; prevHref: string; nextHref: string; prevLabel: string; nextLabel: string; options: { group: string; items: { label: string; detail?: string; href: string; current: boolean }[] }[] })`.
- [ ] Failing test: the button named by the title opens a dialog "Show spending for" listing "This budget", "Last budget", "December 2026", "November 2026" as links with the right hrefs (`/expenses?range=period`, `/expenses?range=period&month=…`, `/expenses`, `/expenses?month=…`), the current one marked `aria-current="true"`; ‹ › links go to the previous/next window; the old "Show" radiogroup is gone.
- [ ] Implement; run; commit `feat(expenses): one period picker`.

### Task 2: DayExpenses inline under the calendar
**Files:** Create `src/components/DayExpenses.tsx`; delete `DaySheet.tsx` (move its tests); modify `Calendar.tsx` (`selected?: IsoDate | null`, selected day gets `aria-pressed="true"` and the dark tile), `ExpensesOverview.tsx`, messages.
**Interfaces:** `DayExpenses({ day, txns, returnTo }: { day: IsoDate; txns: ExpenseTxn[]; returnTo: string })`.
- [ ] Failing tests: Recent shows 5 newest; tapping a day shows its heading, its expenses and "Add expense on Sat 5 Dec" linking `/expenses/new?date=2026-12-05&returnTo=…`; tapping it again or "Show recent" returns to Recent; 9 expenses → 6 + "Show 3 more", which reveals all 9; 7 → all 7; empty day → "Nothing spent on Sun 6 Dec" + add row; delete and mark-checked still work (port the DaySheet tests); "See all expenses" links `/expenses/all?…` with the same range/month.
- [ ] Implement; run; commit `feat(expenses): the day's expenses under the calendar`.

### Task 3: Layout and the All expenses page
**Files:** Modify `ExpensesOverview.tsx`; create `src/app/(app)/expenses/all/page.tsx` (+ content component), messages.
- [ ] Failing tests: the tabs wrapper has `lg:hidden`; on the calendar tab the breakdown card has `hidden lg:flex`; the Analytics tab no longer renders the transactions panel; the All expenses content renders the picker, a back link to /expenses (same range/month), and TransactionsPanel.
- [ ] Implement; full `npm test`, lint, tsc, build; commit; push; PR.
