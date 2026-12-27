@AGENTS.md

Before changing any screen, component or style, read `docs/design-system-rules.md`
and follow it. When you fix a design or component mistake, add a rule there (and a
test if it can be checked automatically) so it doesn't happen again.

Before building any screen, read project/Flow-HO.dc.html on the canvas (https://claude.ai/artifact/VgmZWp2TVTz2jsjHknRrct) and tell David what changed since last time. Sessions that don't build a screen (data fixes, docs, questions) skip it.

At the start of every session, run `npm run changes -- --canvas`. It says in one line whether the canvas has the latest `pocket.css`, from what the change files record. If it says to copy the file, copy it to `project/pocket.css` on the canvas and update that change file's pocket.css line. Open the canvas's own copy only then, or when you're about to change `pocket.css` yourself.
