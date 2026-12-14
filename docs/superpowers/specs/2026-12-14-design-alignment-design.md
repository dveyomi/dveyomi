# Design alignment: every screen matches its board

Approved approach: **A** (audit every board, then fix flow by flow), chosen by David on 14 Dec.

## Why
Screens keep shipping close to, but not the same as, their boards on the canvas
(https://claude.ai/artifact/Ky5Rb42xcoZ24WoeSWGRbj). Examples David found: the Trips list and trip
screen, the calendar, and Budget, where the Spending / Saving / Debts tabs sit in the middle and the
card above them doesn't change with the tab (on the board the tabs are at the very top and each tab
has its own header card). A design that isn't built as drawn is wasted work, and David shouldn't be
the one catching it.

Root causes:
1. Screens were built from a reading of each board's text, reusing older components, and never put
   side by side with the board.
2. The checks we have (layout check, unit tests) prove nothing spills or wraps; they pass on a screen
   that looks nothing like its board.
3. Boards that changed after a screen was built were never rechecked.

## Goal
Every board that isn't marked "explorations", "not chosen" or "kept to compare" is built one to one:
same sections in the same order, same tabs in the same place doing the same thing, same components,
spacing, type sizes, weights, colours and words.

**The board leads; the design system follows.** Each screen is built from its board as drawn. Then
every component the board uses (a card, a tab bar, a list row, a header, a chart) is checked against
the app's component of the same job. Where they differ, a new component is made to match the board,
it replaces the old one everywhere it's used, and the old one is deleted. Existing components are
never kept and restyled to look "close": if the old piece doesn't look like the board, it goes.

## Non-goals
- No new features or flows beyond what's on the boards.
- Design notes on the canvas are never built (rule 1).
- No live database changes unless a board needs data the app doesn't store; any such change is
  raised with David first.

## Anti-goals
- "Close enough" calls made without David. Any difference that is kept on purpose (because the
  board conflicts with real data, an accessibility rule or another board) is listed in the PR for
  David to accept or reject.
- One giant PR he can't review.

## The process
0. **Audit first, on the canvas** (the "Voice entries journey" artifact):
   - Screenshot the whole app twice, at phone width, every screen and sheet in order:
     **as a brand-new user** (sign-up, onboarding, then every screen empty: no expenses, no trips,
     no funds, no debts, no recurring payments) and **as an existing user** with months of data
     (full calendar, a trip running, past trips, funds and debts, recurring payments due).
   - For each screen, also capture its **edge cases and states**: loading, error, offline, one item
     vs many, very long names and amounts (£123,456.78), refunds, over budget, a trip before /
     during / after, first and last day of a budget, Chinese, dark mode. A missing state with no
     board is marked as a gap.
   - Add these to the canvas as new rows, one row per flow. Next to each screenshot goes its board,
     one for one (built on the left, design on the right).
   - Where a screen has no board, or only an old one, a placeholder board saying "New design
     required" goes in its place.
   - Each pair is labelled: matches, differs (with the differences listed), or gap (built with no
     design, designed but not built, or missing from the flow).
   - A component audit (`docs/design-audit/components.md`, and summarised on the canvas): every
     component in the app, marked **new** (matches the boards), **old** (still in use, needs
     replacing), **update** (close, needs changes), or **scrap** (to delete), with where each is used.
   - David reviews the audit before fixes start; it becomes the checklist the fixes work through.
1. **Inventory** (`docs/design-audit/inventory.md`): every chosen board → the route, the state
   (empty, running, finished, sheet open…) and the sample numbers it shows.
2. **Look-alike data**: a seed for the local database that recreates each board's sample numbers
   (Taiwan 4 Dec – 15 Jan, £312.40 spent, etc.), so screenshots can be compared like for like.
3. **Side by side**: for each board, a 390px screenshot of the app in that state next to the board
   (light, and dark where the board has one), saved as one image.
4. **Differences checklist** (`docs/design-audit/<flow>.md`): every difference, one line each,
   ticked off as fixed or listed as a call for David.
5. **Fix one flow per PR**, in this order (after the whole-app Chinese PR):
   1. Budget: tabs at the top with a header card per tab; Saving tab and Debts tab with their
      menus, detail screens and add forms (rows 2 and 3).
   2. Calendar tab and recurring payments (rows 10 and 11).
   3. Trips: where trips sit, then before, during and after, the chart, and stops (rows 4 to 9, 12).
   4. Smart categories (row 1).
   5. Later pass, outside the marked area: Spending tab, Expenses, Add forms, Settings.
   Each PR carries the before / after / board images and the checklist, and isn't merged until
   David says so.
6. **Stop it recurring**:
   - A **structure check** per board (Playwright, `e2e/boards.spec.ts`): the order of sections and
     headings, where the tabs are, which card changes with which tab, which buttons exist and what
     they're called. It fails when a screen drifts from its board. (A pixel-for-pixel diff isn't
     reliable: real data, fonts and the canvas runtime differ, so structure is checked by test and
     looks by the side-by-side images.)
   - The side-by-side images are regenerated by one command and attached to every PR that touches
     a screen.
   - New rules in `docs/design-system-rules.md` and `AGENTS.md`: a screen isn't done until its
     side-by-side image matches and its structure check passes; when a board changes, its screen
     and check change in the same week.

## Constraints
- Where a board and a rule in `docs/design-system-rules.md` disagree, the board wins and the rule is
  rewritten to match it. What still applies:
  - Colours and sizes come from the token file. A colour or size a board uses that the file lacks is
    added to it (with a dark-mode value), and every token added is listed under "Tokens added" in
    that flow's PR for David to see.
  - Each screen works in light and dark.
  - Icons stay Lucide (lucide.dev), drawn through `Icon.tsx`. Where a board's icon doesn't match a
    Lucide icon one for one, the closest Lucide one is used for now and flagged under "Icons to
    revisit" in the PR, for David to decide how to improve later; a new icon is added by name in
    `Icon.tsx`, never imported anywhere else.
  - Every word exists in English and Chinese (Taiwan).
- **Chinese is written for meaning, not translated word for word, across the whole app**, not only
  on screens this pass touches. A first PR rewrites every Chinese string in `zh-TW.ts` this way
  (with a short glossary of the terms used, so the same thing is always called the same); after
  that, each flow's PR keeps its new strings to the same standard. For each string, the Chinese
  is written as a Taiwanese app would say it: natural phrasing and Taiwan terms, short enough for
  the same space, the same word for the same thing across the app. Then a check pass reads the
  Chinese on its own (without the English), notes anything stiff or unclear, and translates it back
  to English to confirm the meaning matches. Changed strings are listed in the PR. A native speaker's
  read is still recommended (already in the backlog), because this pass can't replace one.
- Tests first for behaviour (for example: the header card changes when the tab changes).
- The canvas is the source of truth. Where two boards disagree, the newer chosen one wins and the
  disagreement goes in the PR.

## Scope: the boards David marked
David drew the area on the canvas (14 Dec). It covers these rows, and the inventory starts from them:
1. Smart categories (12, 12b, 12c)
2. Saving tab (13, 13b, 13c, 13e)
3. Debts tab (14 to 14f)
4. Trips 1: find Trips and create a trip (1a to 1k, flag 1e·1 to 1e·4)
5. Trips 2: before the trip (2a to 2e)
6. Trips 3: during the trip (3a to 3j)
7. Trips 4: after the trip and managing it (4a to 4g)
8. Trips 5: the spending chart and its edge cases (5a to 5f)
9. Trips with more than one place: option A only (A1 to A4)
10. Calendar tab (1 to 5)
11. Recurring payments, option 1 (1a to 1h)
12. Where trips sit, option 1 (1a to 1g)

Inside the area but left out, because they were parked or not chosen: 1d "how trips work", the
Trips explainer A and B, and the stops options B1, B2, C1 and C2. Budget's Spending tab, the
Expenses screen and the Add forms aren't in the marked area: they follow in a later pass.

## Calls made by Claude (check these)
- **Which boards count:** the inventory marks any board whose status isn't clear (old version,
  exploration, option) and David ticks the right one once, before fixes start.
- **Desktop:** phone width matches the board exactly; wider screens keep their current layout unless
  a wide board exists (e.g. 10d).
- **Screens with no board** (Settings, Import, sign-in, onboarding, review): not redesigned, but they
  get the new shared components so they match the rest.
- **Animations on boards** (bar grow, + menu bounce) are built, and turned off under reduced motion.
- **Board vs accessibility** (decided by David): accessibility wins (44px taps, 4.5:1 text
  contrast, never colour alone), and the look stays as close to the board as possible. The board
  itself is updated to match, and every such change is logged in `docs/design-audit/a11y-changes.md`
  and the PR: the board, what it was before, what it is now, and why.

## Left to the builder
How the look-alike seed is organised, how images are laid out, and the order of fixes within a flow.
