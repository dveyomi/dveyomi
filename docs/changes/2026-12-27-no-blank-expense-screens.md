# Expenses and recurring payments no longer open blank

- **Date:** 2026-12-27
- **Touched:** App · Docs
- **Pull request:** [#76](https://github.com/dveyomi/dveyomi/pull/76)
- **What:** Tapping an expense or a recurring payment shows its name and amount at once, with its category and date where the list knows them, and grey shapes for the rest until it loads. Add expense, New recurring payment and the recurring payments list show their title and layout at once too. Nothing moves when the rest arrives. Category pills take two lines at most: the least used are left to More when names are long. A test stops any new screen opening blank, and lists the 28 still to do.
- **Why:** David's recording showed 1 to 1.4 seconds of empty screen each time. A second one showed the first version jumping on a trip, and David asked for two lines of pills. The 16 Dec redesign had removed the loaders from forms to follow R111, which is now rewritten.
