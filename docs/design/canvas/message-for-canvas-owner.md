Paste this into a Claude Code session on the canvas owner's account, with the repo dveyomi/dveyomi attached:

---

Please convert the boards on my "Voice entries journey" canvas
(https://claude.ai/artifact/VgmZWp2TVTz2jsjHknRrct) to use its shared design system file, project/pocket.css.

1. Check out the branch claude/gallant-maxwell-2gontg and run npm install.
2. Read docs/design/canvas/convert-boards.md and follow its steps exactly. The converter is
   `npm run canvas:convert`.
3. Change only the board files the converter writes. Don't edit pocket.css, DS1, any design, or the app.
4. Before uploading, do the before-and-after check in step 4 of the guide. If any board looks different in a
   way the guide doesn't list, stop and tell me which.
5. When done, tell me how many boards were converted, skipped and failed, and list the 20 most common
   typed values the converter kept (from report.json).
6. Record it: on a new branch from claude/gallant-maxwell-2gontg, add
   docs/changes/<today>-boards-use-pocket-css.md (Touched: Canvas, following docs/changes/README.md) with the
   counts and the canvas version after the upload, and open a pull request. Don't merge it.
