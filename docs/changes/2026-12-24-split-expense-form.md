# Split the expense form into calculations and screen pieces

- **Date:** 2026-12-24
- **Touched:** Code
- **Pull request:** [#52](https://github.com/dveyomi/dveyomi/pull/52)
- **What:** `ExpenseForm.tsx` went from 741 to 418 lines, with `expenseFormLogic.ts` and `expenseFormParts.tsx`.
- **Why:** It was the most tangled function in the app. Nothing changed on screen.
