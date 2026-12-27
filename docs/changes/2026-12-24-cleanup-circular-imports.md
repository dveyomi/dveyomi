# Clean-up 2: remove the three circular imports

- **Date:** 2026-12-24
- **Touched:** Code
- **Pull request:** [#51](https://github.com/dveyomi/dveyomi/pull/51)
- **What:** Three pairs of files that imported each other now share their names through `src/lib/data/errors.ts` and similar.
- **Why:** Circular imports make code harder to change safely. Nothing changed on screen.
