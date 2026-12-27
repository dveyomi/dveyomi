# Expenses and recurring payments no longer open blank

- **Date:** 2026-12-27
- **Touched:** App · Docs
- **Pull request:** [#76](https://github.com/dveyomi/dveyomi/pull/76)
- **What:** Tapping an expense or a recurring payment shows its name and amount at once, with its category and date where the list knows them, and grey shapes for the rest until it loads. Add expense, New recurring payment and the recurring payments list show their title and layout at once too. A test stops any new screen opening blank, and lists the 28 still to do.
- **Why:** David's recording showed 1 to 1.4 seconds of empty screen each time. The 16 Dec redesign had removed the loaders from forms to follow R111, which is now rewritten.
