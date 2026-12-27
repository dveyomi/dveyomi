# pocket.css after #67, #69 and #71 merged together

- **Date:** 2026-12-27
- **Touched:** pocket.css · Canvas
- **Pull request:** none (the merge of #67, #69 and #71)
- **What:** The live `pocket.css` with all three changes in it, copied to the canvas.
- **Why:** The canvas was missing #67's and #69's motion settings. Known problem, not fixed yet: #69's `--bar-from: 0%` shares its name with the bar's starting colour, so a gradient bar that slides to a new amount draws blank in the app. Fixed in #74 (`--bar-move-from`).
- **pocket.css:** `d95d30086f9b` · Canvas: updated, version `1798376470-b4fd`
