<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Before you write code: what GitHub rejects

GitHub checks every pull request and refuses to merge it if any check fails. Know the limits before you
start, and shape the code to fit them as you write it:

- **No app file over 400 lines, and no function scoring over 20 for complexity** (`npm run lint`; tests,
  generated types and the wording files have no length limit). Plan the split as you write: the
  calculations in a `…Logic.ts` file, the screen pieces in a `…Parts.tsx` file, as the expense form and the
  Expenses screen do. Don't write one big file and split it once GitHub fails it.
- **Code that was already over is listed in `code-limits.json`.** It may shrink, never grow. When you bring
  one down, lower or remove its entry. Raising a number or adding a file needs David's yes.
- **No unused code** (`npm run unused`, Knip): no file, export or package that nothing uses. Delete what you
  replace in the same change.
- **Start every branch from the latest `claude/gallant-maxwell-2gontg`.** A branch made before a limit was
  added has neither the rule nor its lint setting, so it passes on your machine and fails on GitHub (#68 did,
  on 27 Dec).
- **Run `npm run check` before every push.** It runs exactly what GitHub's first job runs: types, lint,
  unused code and the unit tests. Add `npm run test:db` (with `npx supabase start`) when you touch the
  database or its tests.
- **The push guard** (`.githooks/pre-push`, switched on by `npm install`) runs types, lint and unused code
  before every `git push`, about a minute, and refuses the push if one fails. Fix the problem; don't push
  with `--no-verify`. `src/design/pushGuard.test.ts` keeps `npm run check` and the guard in step with
  GitHub's checks.

## Design system

Before changing any screen, component or style, read `docs/design-system-rules.md`
and follow it. The agreed rules are in `docs/design/rules.md`, the boards to build are in
`docs/design/boards` (with exact values in `docs/design/source` and the component and token spec in
`docs/design/design-system.md`), and what wins when sources disagree is in
`docs/superpowers/specs/2026-12-15-redesign-design.md`. When you fix a design or component mistake, add a rule there (and a
test if it can be checked automatically) so it doesn't happen again.

## Changes

Every pull request adds one file to `docs/changes/` saying what changed and why (how, in
`docs/changes/README.md`). One file per change, so two pull requests never clash; `npm run changes` reads
them newest first. Any change to the design system's tokens also changes `docs/design/canvas/pocket.css`:
copy that file to the design canvas (`project/pocket.css` on https://claude.ai/artifact/VgmZWp2TVTz2jsjHknRrct)
in the same step, so the app and the canvas always match, and put its fingerprint and the canvas version in
the change file. `npm run changes -- --canvas` says in one line whether the canvas is behind. `src/design/changes.test.ts` fails on a change file missing a part, and when `pocket.css`
changed with no change file for it.

## Tests

- **Database tests never pin today.** `record_leftover`, `close_cash` and `import_expenses` refuse a
  "today" more than a day from the database's date, so a fixed `const TODAY = "2026-11-21"` passes
  the day it's written and fails from the next (28 tests did). Write dates as fixed, readable dates
  and run them through `datesFrom(writtenOn)` from `src/db/testDates.ts`, or use `realToday()`. A
  test about calendar maths may keep fixed dates only if it sends the real today to anything that
  checks it, and it must be listed, with its reason, in `src/db/testDates.test.ts`, which fails on
  any other pinned today.
- **Database tests never write a month name for a shifted date.** A period made with `at("2026-10-01")`
  is October one day and November the next, so `monthLabel: "October"` goes red as the calendar
  moves (11 tests would have on 22 Dec). Expect `monthName(at("2026-10-01"))` from
  `src/db/testDates.ts`. `src/db/testDates.test.ts` fails on a month name in a string in any database
  test using `datesFrom` (test titles and comments don't count).
- **A change that alters data shapes updates the database tests in the same change.** Run
  `npm run test:db` (with `npx supabase start`) before opening a pull request, not only `npm test`:
  a category gaining `icon` and `colour` left a database test stale for weeks.
- **Test helpers must not depend on running inside an AI session.** The Supabase CLI wraps
  `db query` output differently when it detects an AI assistant, so a helper that read only one
  shape passed here and failed on GitHub. Run database tests once as GitHub does
  (`env -u AI_AGENT -u CLAUDECODE npm run test:db`) when you touch test helpers.
- **Trigger functions never call `private.*` functions by name.** Signed-in users may use the
  private schema but the server's own account (service_role) may not, so such a trigger works in
  the app and fails for admin writes (migration 0019's cash triggers did; 0020 fixed them).
  `src/db/rls.db.test.ts` checks every trigger.
- **e2e locators exclude hidden copies.** With `cacheComponents`, Next keeps hidden copies of screens in
  the DOM (Activity, and streamed content not yet revealed), and a CSS `page.locator()` matches them too, so
  a test fails at random on a cold server (the bills-chip test did). Filter every `page.locator(...)` with
  `.filter({ visible: true })`, or use `getByRole`, which skips hidden elements
  (`node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md`, "end-to-end testing").
  `src/design/e2eLocators.test.ts` checks every spec.
- **e2e steps never copy the app's words.** Find a button or heading by role, or by the active locale's
  own messages (`enGB.x.y` in an English-only test, `words(page)` from `e2e/audit/say.ts` in one that runs in
  both languages): a typed "Add money" goes stale when the string changes and isn't on the Chinese screen.
  `src/design/e2eWords.test.ts` fails on a locator given a copy of an app string, or any Chinese.
- **Code size, complexity and unused code** are at the top of this file, under "Before you write code".
- **GitHub runs every check** (types, lint, unused code, unit and database tests) on each pull request and once
  a day (`.github/workflows/checks.yml`). Don't merge with a red check, and don't call a failing
  test "already failing on main": find out why.
