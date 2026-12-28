# Message for the canvas owner session: tidy every board (28 Dec decisions)

Paste this into a session on the account that owns the "Voice entries journey" canvas.

---

Please tidy every flow board on the "Voice entries journey" canvas (https://claude.ai/artifact/VgmZWp2TVTz2jsjHknRrct) with the 28 Dec design decisions.

1. Get the latest `claude/gallant-maxwell-2gontg` and run `npm install`.
2. Read `docs/design/canvas/convert-boards.md`, the "tidy pass" section, and `docs/design/audit/2026-12-28-off-system-values.md` (the decisions).
3. Download every `project/Flow-*.dc.html` and `project/pocket.css` from the canvas into one empty folder.
4. Check the canvas `pocket.css` is the same as `docs/design/canvas/pocket.css` in the repo. If not, stop and ask me.
5. Run `npm run canvas:convert -- <that folder> <an empty out folder> --tidy`.
6. Before uploading, render 10 boards before and after, side by side at 390 wide, light and dark, one from each flow row, including C2, B1, H4-2 and a DK board. Only the differences listed at the end of the tidy-pass section are expected. Anything else: stop and tell me which board.
7. Upload only the boards whose report entry changed something, over the old ones. Change nothing else on the canvas.
8. Tell me how many boards changed, were left alone and failed, the 20 most common values still kept (from report.json), and the new canvas version. Add a file to `docs/changes/` with those numbers and open a pull request for it. Don't merge it.
