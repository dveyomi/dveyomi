# Pocket redesign: build the 15 Dec canvas one to one

Approved by David on 15 Dec 2026. Follows on from `2026-12-14-design-alignment-design.md`
(audit done, PR #26); this spec replaces its steps 1–4 of the design-system rebuild and its
flow order, because the redesign and the new design system now exist.

## Why
The app is live, but screens were built "close to" their boards: the builder swapped the
board's components for the nearest ones in the old `src/components/ui` set, so nothing matched
one for one (the 14 Dec audit found 45 differences and 0 exact matches). Since then David has
redesigned the whole app on the canvas, added the missing screens, and built a new design
system from the flow (DS1–DS4), with dark mode (DS7) and accessibility fixes. This spec
says how to bring the code to that design without drifting again.

## Source of truth
1. **The boards.** `docs/design/boards/<ID>.png` (390 px, as the canvas renders them) and
   `docs/design/source/<ID>.html` (the same board's markup, for exact sizes and colours; it
   needs the canvas runtime to run, so read it as text). The live canvas is
   https://claude.ai/artifact/Vm8irBABqmkKtrUrGAvCRh ("Voice entries journey"); the files in
   the repo are a snapshot of it taken on 15 Dec, and they win if the two ever differ until
   David re-exports.
2. **The design system.** `docs/design/design-system.md` (written from DS1–DS4, DS6, DS7) and
   the boards `DS1`–`DS4`, `DS7`.
3. **The inventory.** `docs/design/inventory.md`: every board in flow order with its route,
   whether it's NEW or redesigned, what each tap opens, and its design notes.
4. **What changed and why.** `docs/design/changes-2026-12-15.md`.
5. **Every rule we agreed.** `docs/design/rules.md` (R1–R111, board DS8): money, budgets, leftover,
   trips, recurring, adding, voice, components, look, accessibility, words and process.
6. **How the flows work.** `docs/design/flows.md` (board DS9): date and event triggers, each flow
   step by step, and the full tap map (what opens what, and what opens each screen).

Order when they disagree: a board's own design note > the board image > `rules.md` / `flows.md` > `design-system.md` >
`docs/design-system-rules.md` > the code. Any disagreement you find is reported to David, not
settled by picking the closest thing.

## Scope
- Every board in `docs/design/inventory.md` marked **NEW** (51) or **redesigned** (112).
- Dark mode for every screen, from the DS7 tokens (the 20 `DK-*` boards are the reference).
- The Appearance setting (I8) reusing the existing `ThemeChooser` behaviour (`theme` cookie,
  `data-theme` on `<html>`).
- Out of scope: boards marked **do-not-build** (B7b, D9b-tip, Moments), design notes, canvas
  titles and sticky notes, any feature not on a board.

## The rules this build follows
1. **One to one, never "closest".** If a board shows a component, build that component from
   `design-system.md` in `src/components/ds/`. Do not restyle or reuse a component from
   `src/components/ui/` for it. When nothing old fits, that's expected, not a reason to
   compromise.
2. **New components only from the spec.** `src/components/ds/` is written from
   `design-system.md` and the boards alone. Behaviour that isn't about looks moves over
   unchanged with its tests: money and date formatting, currency helpers, focus handling,
   screen-reader labels, translations, the Lucide icon list (`Icon.tsx`).
3. **Old goes when new lands.** When a screen moves to `ds/`, the old component it used is
   deleted in the same PR if nothing else uses it. At the end `src/components/ui/` is gone and a
   lint rule fails any import of it.
4. **Tokens only** (existing rule 4). The token table in `design-system.md` is the target.
5. **Proved side by side.** A screen is done when (a) its structure check passes
   (`e2e/boards.spec.ts`: sections and headings in order, tabs and where they sit, buttons and
   their words, what each tap opens), (b) the layout check passes, and (c) its side-by-side
   image (app at 390 px next to the board PNG, light and dark) is attached to the PR and David
   has looked at it.
6. **Keep everything on a screen** unless the board removed it (existing rule 1).
7. **Data first, then looks.** Where a board needs data the app doesn't store (see "Data the
   boards need"), stop and ask David before any migration. No live database change without
   his yes.
8. **English and Chinese (Taiwan)** for every new string; same terms as `docs/design-audit/zh-glossary.md`.

## Decisions made on the canvas (build these exactly)
- **Leftover money, one standard.** The question card (amount, a context line, a divider, the
  question as a 17/600 title, choice boxes, then the primary button and Decide later inside the
  card). "Default" / "Suggested" only where we recommend a choice, never on a question about the
  past. Button tense follows the question: "Carry over £373.83" (what to do) vs "Confirm" (what
  happened, H4-8). After choosing: a green line in the card and a toast with Undo (D9c, H4-3,
  H4-3c). Coming back later: a quiet row, amount left, where it went right (D9r, H4-5, H4-5b).
  Not decided yet: an amber "Action required" pill on the "Last budget ended" card (D1b), Review
  opens D9. In a new budget the left over shows once, in the plan (D8 row "Left over · From your
  last budget"), and never on the budget screen (D1c). No Change link anywhere: Undo, then Move
  money.
- **Budget card, one line.** Under the bar: "£X a day · N days left" (decided 15 Dec, option 3):
  X = (left to spend − essentials still to buy − bills still due in want categories) ÷ days left,
  today included, rounded to the penny. Essentials still to buy = for each *need* category (the
  user's own need/want tag, set on Add / Edit category), the larger of its money left and its
  bills still due, so a bill in a need category (rent in Housing) is held back once. Bills are
  the recurring payments due from today to the end of the budget. Below £0 shows £0.00 and says
  why. Tapping the line opens the "how it's worked out" sheet (D1i). No "spent" line and no
  separate Safe to spend line. Bills row: "£122.98 in bills by 23 Dec ·
  5 payments ›" (opens Recurring). Tapping the bar shows a tooltip "£1,529.25 spent of £3,886.23"
  (D1t). Same card on D1, D1b, D1c, D2, E4.
- **Category screen.** Five expenses, then "See all 9 expenses ⌄" that expands the card in place
  (D3e), "Show less ⌃" folds it. The summary line has no expense count.
- **Recurring suggestion (E6).** "Is Netflix a monthly payment? You paid £10.99 on 20 Sep, 20 Oct
  and 20 Nov." with "Yes, add it" / "No" (48). Both just answer: the card goes and a toast
  confirms with Undo (E6y, E6n). Neither opens another screen.
- **Borders by need.** Field border (#8A8C99, 3.3:1) only on empty text fields, picker rows,
  checkboxes and the empty radio ring. Pills and choice boxes use the lighter control border
  (#C9CBD6) because their words identify them. Calendar day cells and card outlines use the line
  colour (#DEDFE7). Row dividers #ECECF2.
- **Ink 3** is #6E7080 (4.9:1) for placeholders, captions and chevrons.
- **Tips** have no icon (D10, H3-10); a tip's action is a brand text link, no pill.
- **No arrow after inline text actions** on banner cards ("Review", "Decide").
- **Appearance** row in Settings (shows System) opens I8: System (default, follows the phone) /
  Light / Dark on the list picker (PK2).
- **Shared pickers.** Every Date, Next payday and Next payment row opens the date picker sheet
  (PK1); every "pick one" row opens the list picker sheet (PK2).
- Everything else in `docs/design/changes-2026-12-15.md` and the DS6 table.

## Data the boards need (check before building the screen)
Confirm each against `src/lib/calc`, `src/lib/data` and `supabase/migrations`; anything missing
is listed in the PR description and raised with David before code:
- Budget review choices: carry into next budget (default), move to a fund (suggested), split
  between budget and funds (D9d), decide later (left over carried in automatically), and
  undo of each. Existing: `record_leftover` (migrations 0008, 0011), `src/lib/calc/leftover.ts`.
- Leftover cash after a trip: "I still have it" (kept for the next trip), "I changed it back",
  "I spent it", and undo. Existing: `close_cash` (0016, 0020).
- The daily figure (decided by David, 15 Dec): today `summarise` in `budget.ts` takes off only
  *needs left*. The new rule also takes off bills still due in want categories, each bill once
  (bills from `src/lib/calc/upcoming.ts` / `recurring.ts`, need/want from each category's
  `kind`). Board numbers: D1 (£2,356.98 − £145.57 − £122.98) ÷ 11 = £189.86; D1b and D1c
  (£4,260.06 − £1,470.00 − £122.98) ÷ 31 = £86.03, where Housing holds back £950 (its rent, once);
  E4, no recurring set up, (£2,356.98 − £145.57) ÷ 11 = £201.04.
- Recurring: a suggested repeat can be dismissed for good (E6n); a single payment has its own
  screen (E7) and a new-payment form (E8).
- Trip / At home tag on each voice row (CT13) and the Trip row on the add form (CT2).

## Testing
- Unit tests beside every new `ds/` component and every changed calc function (Vitest,
  Testing Library), written first.
- `e2e/boards.spec.ts`: one structure check per board in scope, run on the look-alike seeds
  (`e2e/audit/seed.ts`: new user and existing user).
- `e2e/layout.spec.ts`: every new screen and sheet added.
- `scripts/compare-boards.ts`: one command that writes `compare/<ID>.png` (app left, board
  right, light and dark) for the PR.
- Database tests (`npm run test:db`) whenever data shapes change.

## Done means
Every NEW and redesigned board passes its structure check, its side-by-side image has been
approved by David, light and dark, English and Chinese; `src/components/ui/` is deleted; the
rules file points at this snapshot.
