# Design alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every chosen board in David's marked area is built one to one, every gap is found and shown on the canvas, and drift is caught automatically from now on.

**Architecture:** Audit first (screenshots of the whole app for a new and an existing user, every state, laid next to the boards on the canvas, plus a component audit), David reviews it, then one PR per flow replaces old components with board-matching ones. A per-board Playwright structure check and a one-command side-by-side image set stop drift.

**Tech Stack:** Next.js, Tailwind tokens, Supabase (local only), Vitest, Playwright, the canvas artifact (Design type).

**Spec:** `docs/superpowers/specs/2026-12-14-design-alignment-design.md`

## Global Constraints
- The board leads. Old components that don't match are replaced everywhere and deleted, never restyled.
- Tokens only; a colour or size a board needs is added with a dark value and listed under "Tokens added" in the PR.
- Icons are Lucide through `Icon.tsx`; mismatches listed under "Icons to revisit".
- Accessibility wins over a board (44px taps, 4.5:1 text, never colour alone); the board is updated and the change logged in `docs/design-audit/a11y-changes.md` (board, before, after, why).
- Chinese is written for meaning across the whole app, with a glossary; each string checked on its own and back-translated.
- Light and dark, en-GB and zh-TW, on every screen.
- No live database changes without David's yes. Nothing merges without David's yes.
- Canvas design notes are never built. Parked / not-chosen boards are out of scope.

## Skills used, and where
- Every task: superpowers:test-driven-development, superpowers:verification-before-completion,
  superpowers:systematic-debugging (on any failure).
- Task 1 (Chinese): design:ux-copy (plain, consistent wording; same rules in Chinese).
- Tasks 2–3 (seeds, capture): run (launch and drive the app), supabase:supabase (local seeds only).
- Task 4 (audit on the canvas): anthropic-skills:artifact-emulator (see the canvas as David does),
  design:design-critique (hierarchy, consistency, per pair), design:design-system (component audit:
  new / old / update / scrap), design:accessibility-review (WCAG AA per screen), Mobbin (references
  for every "Needs redesign" gap).
- Tasks 5–8 (fixes): design:design-handoff (turn each board into an exact spec: spacing, sizes,
  states), ui-ux-pro-max:design-system (tokens), ui-ux-pro-max:ui-ux-pro-max and impeccable:impeccable
  (polish and motion against the board), dataviz (charts and the ring), design:ux-copy (every new
  word), web-design-guidelines and vercel-react-best-practices / next-best-practices (code quality
  and speed), design:accessibility-review again on the result.
- Every PR: code-review (correctness), simplify (clean-up), superpowers:requesting-code-review (the
  final independent review).
- Not available as a skill: a native Chinese reviewer and visual-diff tooling. The Chinese check is
  done by hand as described in Task 1; looks are compared by the side-by-side images.

## Review Focus
1. Budget tab switch: the header card must change with Spending / Saving / Debts (David's example) — structure check in Task 5.
2. Empty vs full: every list screen in both states (new and existing user) — covered by Task 2's two seeds and Task 3's capture list.
3. Long names and £123,456.78 in English and Chinese on every changed screen — the layout check in each flow task.
4. Trips at each stage (before / during / after, with and without budget) — Task 7's structure checks.
5. Dark mode on new tokens — tokens test in each flow task.

---

### Task 1: Whole-app Chinese rewrite
**Files:** Modify `src/i18n/messages/zh-TW.ts`; Create `docs/design-audit/zh-glossary.md`, `docs/design-audit/zh-changes.md`.
- [ ] Write the glossary first (budget, fund, trip, Left to spend, Left to pay, Paid, expense, category, cash, card, debt, recurring…), Taiwan terms.
- [ ] Rewrite every string for meaning, block by block; same space or shorter; same term every time.
- [ ] Check pass: read each block's Chinese alone, back-translate, log every change (key, before, after, why) in `zh-changes.md`.
- [ ] Run `npx tsc --noEmit && npx vitest run` → all pass; layout check in Chinese → passes.
- [ ] Commit, push, open PR "Chinese written for meaning across the app". Stop for David.

### Task 2: Look-alike seeds (new user, existing user)
**Files:** Create `e2e/audit/seed.ts` (exports `seedNewUser(stack, admin)` and `seedExistingUser(stack, admin)` returning `SeededUser`).
- [ ] New user: signed up, onboarding not done.
- [ ] Existing user: months of data matching the boards' sample numbers (Taiwan 4 Dec–15 Jan, £312.40 spent; Japan with budget £2,000, £800 saved; Paris past; funds, debts 14–14f, recurring 1a–1h, a full calendar).
- [ ] Test: `e2e/audit/seed.spec.ts` asserts the Trips list shows "Day 10 of 43" relative to the seeded today and the Saving tab lists the board's funds.
- [ ] Commit.

### Task 3: Capture the whole flow, every state
**Files:** Create `e2e/audit/capture.spec.ts`, `docs/design-audit/inventory.md`.
- [ ] Inventory: each board in the marked area → route, state, sample numbers; only the 12 rows in the spec's Scope count.
- [ ] Capture list per screen: new user (empty), existing user (full), sheets/menus open, loading, error, offline, one vs many, long names and £123,456.78, refunds, over budget, trip before/during/after, first/last budget day, Chinese, dark.
- [ ] `E2E_AUDIT=<dir> npx playwright test e2e/audit --trace off` writes `<flow>/<nn>-<state>[-dark|-zh].png` at 390px.
- [ ] Commit.

### Task 4: Put the audit on the canvas, plus the component audit
**Files:** canvas artifact (new rows "Audit · <flow>"), `docs/design-audit/<flow>.md`, `docs/design-audit/components.md`.
- [ ] Per flow: a row of pairs, built screenshot on the left, its board on the right; "Needs redesign" placeholder where no board or an old one; each pair labelled matches / differs (differences listed) / gap.
- [ ] Component audit: every component in `src/components` and `src/components/ui`, marked new / old / update / scrap, with where it's used; a summary board on the canvas.
- [ ] Publish the canvas; send David the links. **Stop: David reviews the audit.** His answers turn each flow checklist into the fix list for Tasks 5–8.

> **Superseded:** Tasks 5–10 below are replaced by `docs/superpowers/plans/2026-12-15-redesign.md`. Do not build from them.

### Task 5: Budget — tabs at the top, a header card per tab, Saving and Debts (rows 2, 3) (SUPERSEDED, see docs/superpowers/plans/2026-12-15-redesign.md)
**Files:** from the audit checklist; Test `e2e/boards.spec.ts` (Budget section), unit tests beside changed components.
- [ ] Structure test first: tabs are the first control under the header; switching to Saving shows the Saving header card (board 13) and to Debts the Debts card (14); sections and headings in board order.
- [ ] Watch it fail; build to the boards, replacing old components; delete replaced ones.
- [ ] Side-by-side images regenerated; layout check, unit tests, types, lint pass.
- [ ] PR with before/after/board images, checklist, Tokens added, Icons to revisit, a11y changes. Stop for David.

### Task 6: Calendar tab and recurring payments (rows 10, 11) (SUPERSEDED, see docs/superpowers/plans/2026-12-15-redesign.md)
- [ ] Same shape as Task 5: structure tests for CalD1–CalE2 and Rec1a–Rec1h states, then build, images, PR.

### Task 7: Trips (rows 4–9, 12) (SUPERSEDED, see docs/superpowers/plans/2026-12-15-redesign.md)
- [ ] Same shape: structure tests for every trip board (J01–J21, E1–E7, TripExpenses, TripAfter, TripCashOut, TripConvert, charts 5a–5f, A1–A4, T1a–T1g), then build, images, PR.

### Task 8: Smart categories (row 1) (SUPERSEDED, see docs/superpowers/plans/2026-12-15-redesign.md)
- [ ] Same shape for 12, 12b, 12c.

### Task 9: Make it stick (SUPERSEDED, see docs/superpowers/plans/2026-12-15-redesign.md)
**Files:** `package.json` (script `audit:images`), `docs/design-system-rules.md`, `AGENTS.md`, `.github/workflows/checks.yml`.
- [ ] `npm run audit:images` regenerates the side-by-side set.
- [ ] Rules: a screen isn't done until its side-by-side matches and its structure check passes; a changed board changes its screen and check in the same week; the board leads.
- [ ] `e2e/boards.spec.ts` runs in CI with the layout check.
- [ ] Commit, PR.

### Task 10: Speed and clean-up (after the flow fixes) (SUPERSEDED, see docs/superpowers/plans/2026-12-15-redesign.md)
Skills: vercel-react-best-practices, next-best-practices (read `node_modules/next/dist/docs/` first),
simplify, code-review, superpowers:systematic-debugging.
- [ ] Measure first: build, start, and time with Playwright the main screens and taps (Expenses,
  calendar previous/next month, Budget tabs, a trip, Analytics): server time, number of database
  queries per page, client bundle size. Record the numbers in `docs/design-audit/speed.md`.
- [ ] Calendar month change (David: lags, no feedback). Cause found so far: previous / next month
  are links (`ExpensesPeriodPicker.tsx`), so each tap re-renders the whole page on the server and
  re-runs every query, with nothing on screen until it returns. Test first, then: instant feedback
  on tap (the arrow shows pressed and the calendar dims or shows a skeleton while loading),
  prefetch the neighbouring months, and cut the queries a month change re-runs.
- [ ] Every tap that loads gets feedback the same way (one shared pending style, added to the design
  rules).
- [ ] Fix the biggest wins found by measuring (queries in loops, waits that could run together,
  layout-level queries on every page, large client bundles); re-measure, before/after in the PR.
- [ ] Clean-up with simplify: dead code, duplicated helpers, unused words; behaviour unchanged, all
  tests green.

### Later pass (outside the marked area)
Spending tab, Expenses, Add forms, Settings: same process once the above is merged.
