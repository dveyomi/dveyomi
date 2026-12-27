# One folder for every change, and pocket.css kept in sync

- **Date:** 2026-12-27
- **Touched:** Docs · Code
- **Pull request:** [#72](https://github.com/dveyomi/dveyomi/pull/72)
- **What:** This folder: one file per change, `npm run changes` to read them newest first (`-- --canvas` for whether the canvas has the latest `pocket.css`), and a test that checks every file. A rule in `AGENTS.md` and the design rules: every pull request adds a file here, and a `pocket.css` change is copied to the canvas in the same step.
- **Why:** Changes were written down in four places, and 25–27 Dec only in pull requests. One file per change means two pull requests never clash. The handover board is now read only before building a screen, and the canvas's `pocket.css` only when a change file says it isn't copied, to save reading them every session.
