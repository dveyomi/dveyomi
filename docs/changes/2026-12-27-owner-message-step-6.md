# The canvas owner's message asks for a change file

- **Date:** 2026-12-27
- **Touched:** Docs
- **Pull request:** [#75](https://github.com/dveyomi/dveyomi/pull/75)
- **What:** Step 6 in `docs/design/canvas/message-for-canvas-owner.md`: after converting the boards to `pocket.css`, the session adds a change file in `docs/changes/` with the counts and the canvas version, and opens a pull request without merging it.
- **Why:** The board conversion happens on the canvas, not in the app's code, so without this step it would be the one change missing from the log.
