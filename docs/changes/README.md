# Changes

Every change to Pocket, one file each: the app, the canvas, `pocket.css`, the database, the docs and the
code. Read them newest first with:

```bash
npm run changes
```

GitHub lists this folder oldest first, so the newest change is at the bottom of the list.

## Adding a change

Every pull request adds one file here. Because each change is its own file, two pull requests never edit
the same file and never clash.

- **Name:** `YYYY-MM-DD-topic.md`, the date it went live and a few words in lower case with hyphens, such as
  `2026-12-27-bars-split-colours.md`.
- **Contents:**

  ```markdown
  # A title that says what changed

  - **Date:** 2026-12-27
  - **Touched:** App · pocket.css
  - **Pull request:** [#71](https://github.com/dveyomi/dveyomi/pull/71)
  - **What:** what changed, as someone using the app or the canvas would see it.
  - **Why:** why it changed: the problem, or David's choice.
  - **pocket.css:** `e8154035b07e` · Canvas: updated, version `1798370583-83b2`
  - **Details:** a link to a longer write-up, if there is one
  ```

- **Touched** is any of App, Canvas, pocket.css, Database, Docs, Code, separated by `·`.
- **pocket.css** is needed when Touched has pocket.css. It gives the file's fingerprint
  (`sha256sum docs/design/canvas/pocket.css | cut -c1-12`) and where the canvas copy stands: `updated,
  version <what get_artifact gives>`, or `not yet` (then tell David, and the next session copies it over and
  updates the line).
- **Details** is optional. Long write-ups, such as the canvas change briefs in `docs/design/`, stay in their
  own files and are linked from here.

`npm run changes -- --canvas` reads the newest `pocket.css` change and says in one line whether the
canvas still needs the file. Every session runs it at the start (`CLAUDE.md`), so a `not yet` is picked up
without anyone opening the canvas to compare. It trusts what the change file says: a copy marked
`updated` that was never made isn't caught.

`src/design/changes.test.ts` fails when a file is missing a part, and when `pocket.css` has changed with no
entry carrying its new fingerprint.

## What isn't here

- The rules as they stand now: `docs/design/rules.md` and `docs/design-system-rules.md`.
- David's decisions and the reasons: `docs/design/decisions-for-david.md`.
- What to do before a release: `docs/release-checklist.md`.
- What hasn't been built: `personal-finance-app-backlog.md`.
