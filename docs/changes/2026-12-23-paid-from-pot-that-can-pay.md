# Paid from: never use a pot that can't pay

- **Date:** 2026-12-23
- **Touched:** App
- **Pull request:** [#40](https://github.com/dveyomi/dveyomi/pull/40)
- **What:** On a trip's dates, Paid from picks the trip's pot only when it holds enough, otherwise Spending money. Saving refuses a short pot picked by hand, and the server checks the same.
- **Why:** An expense was paid "From Taiwan" when the pot held £0, so £131 counted nowhere and the left-over figure was £131 too high.
