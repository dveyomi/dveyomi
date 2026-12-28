# Budget: fewer database requests, less waiting

- **Date:** 2026-12-27
- **Touched:** App
- **Pull request:** [#66](https://github.com/dveyomi/dveyomi/pull/66)
- **What:** Budget asks the database in 2 rounds instead of 5, and 33 requests instead of 42.
- **Why:** Budget was slow to open. Nothing changed on screen.
