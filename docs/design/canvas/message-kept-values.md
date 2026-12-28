# Message for the canvas owner: send the full list of kept values

Paste this into the Claude Code session on the canvas owner's account that ran the board conversion:

---

Please send me the full list of values the board converter kept, not only the top 20. Change nothing on the
canvas or in the app.

1. From the converter's report.json for the 285 converted boards, write
   docs/design/audit/2026-12-28-board-off-system.json: one row per kept value with
   {"property", "value", "times", "boards", "where": [up to 8 board names]}, sorted by property, then by times.
   Include every kept value, colours too, and mark the yellow design notes' colours (#FFF6D6, #C99700,
   #4D3D00) with "note": true.
2. Commit it on a new branch, claude/board-kept-values, from claude/gallant-maxwell-2gontg, push it, and tell
   me the branch name and how many rows it has. Don't open a pull request.
