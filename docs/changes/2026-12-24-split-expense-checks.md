# Split the expense checks into one per field

- **Date:** 2026-12-24
- **Touched:** Code
- **Pull request:** [#54](https://github.com/dveyomi/dveyomi/pull/54)
- **What:** `validateExpense` is now one small check per field; complexity 61 → 14.
- **Why:** Easier to change one check without breaking the others. Same answers on 300,000 random inputs.
