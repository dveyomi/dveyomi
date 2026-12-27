# Limit code size and unused code on GitHub

- **Date:** 2026-12-26
- **Touched:** Code
- **Pull request:** [#64](https://github.com/dveyomi/dveyomi/pull/64)
- **What:** GitHub rejects a function with complexity over 20, an app file over 400 lines, and unused files, exports or packages. Code already over is listed in `code-limits.json`.
- **Why:** Stops new code getting too big or tangled.
