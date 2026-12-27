# Split the Expenses screen into calculations and screen pieces

- **Date:** 2026-12-24
- **Touched:** Code
- **Pull request:** [#53](https://github.com/dveyomi/dveyomi/pull/53)
- **What:** `ExpensesOverview.tsx` went from 358 to 147 lines, with `expensesOverviewLogic.ts` and `expensesOverviewParts.tsx`.
- **Why:** The second most tangled function. Nothing changed on screen.
