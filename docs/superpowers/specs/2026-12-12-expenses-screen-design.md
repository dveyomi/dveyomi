# Expenses screen: design (step 2 of 5)

Agreed on the design canvas (rows "Expenses: one control for the period" and "Calendar tab").

## Goals
- **One period control** instead of the Month / Budget period switch and the separate month row:
  a button showing the period ("December 2026 ⌄", or "24 Nov – 23 Dec") with ‹ › on either side.
  Tapping it opens a sheet "Show spending for" with two groups: Budget periods (This budget,
  Last budget) and Calendar months (this month, last month). The same picker on every Expenses view.
- **Phones:** Calendar / Analytics tabs (the shared switch). **Wider screens (lg):** no tabs; the
  calendar and its list on the left, Where it went and the comparison on the right.
- **Under the calendar, your expenses, not totals:** "Recent" (newest 5 in the view). Tap a day and
  the same list shows that day; tap the same day again or "Show recent" to go back. No ✕.
- **A day's list:** up to 7 show in full; from 8, the first 6 and "Show N more" opens the rest in
  place. Under the list, "+ Add expense on Sat 5 Dec" (dashed circle row) opens the add form on that
  date. An empty day says "Nothing spent on Sat 5 Dec" with the same add row. Delete and "mark as
  checked" (auto-added recurring) work as in the old day sheet.
- **See all expenses ›** under the list opens a full page, /expenses/all, for the same period:
  search, category filter, grouped by day (the existing transactions panel), with a back link.

## Non-goals
- Category colours on the donut (step 3 adds category colours).

## Approaches
1. Keep the day sheet and add the list beside it: two ways to see a day, more to maintain.
2. **Move the day sheet's contents inline under the calendar (chosen):** one reusable `DayExpenses`
   list holds delete/check/add; the sheet goes away.
3. A new page per day: loses the calendar while browsing days.

## Builder's calls
- "Last budget" / "last month" are relative to the period being viewed's current real period (today), not the one on screen.
- The full page reuses `TransactionsPanel`; on phones the Analytics tab keeps its breakdown and comparison but loses the long list (it moves to /expenses/all).
