# Error messages: lookup tables instead of one long list

- **Date:** 2026-12-24
- **Touched:** Code
- **Pull request:** [#55](https://github.com/dveyomi/dveyomi/pull/55)
- **What:** The 45-case error list became two lookup tables, and a test fails if an error has no translated message.
- **Why:** Complexity 57 → under 5. No wording changed.
