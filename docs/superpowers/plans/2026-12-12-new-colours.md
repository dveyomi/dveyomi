# New colours and shared pieces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reskin the app in the chosen periwinkle palette, unify the switch style, and rebuild the Budget card around a reusable pace bar.

**Architecture:** Colours live only in `src/design/tokens.css` (mapped in `globals.css`); components read tokens through Tailwind classes. New reusable pieces: a `switchStyles` helper shared by both switch components, a `PaceBar` ui component, a `pace()` calc, and a `BudgetSummaryCard` component the Budget tab renders.

**Tech Stack:** Next.js 16, React, Tailwind v4, Vitest + Testing Library.

**Spec:** docs/superpowers/specs/2026-12-12-new-colours-design.md

## Global Constraints

- No hex, rgb or px literals outside `tokens.css` (enforced by `src/design/tokens.test.ts`).
- Fill tokens (accent, danger, warning, positive) never colour text; text uses the `-fg` tokens.
- Every tap target at least 44px (`min-h-11`).
- Every user-facing string in `src/i18n/messages/en-GB.ts` and `zh-TW.ts`.
- Reduced motion: no animation (`motion-reduce:animate-none`).

## Review Focus

- Over budget (spent > pool): the bar fills fully in danger and the pace line says over budget, never "under pace".
- First and last day of a period: the today marker sits inside the bar (0 < share ≤ 1), never past either end.
- Pool of £0: no division by zero; bar empty, pace £0.
- Dark mode: the selected switch pill is visible on its track (`--pill` differs from `--card-raised`).
- Long figures (£12,345.67) and zh-TW text fit the card at 390px without wrapping the pace line into the bar.

---

### Task 1: Tokens (done)

Palette written to `tokens.css` and mapped in `globals.css` (`--pill`, `--accent-2`, `--shadow-pill`); the approved-dark-palette test updated. `npx vitest run src/design/tokens.test.ts` → 35 passed.

### Task 2: One switch style

**Files:**
- Create: `src/components/ui/switchStyles.ts`
- Modify: `src/components/ui/SegmentedTabs.tsx`, `src/components/ui/RadioSegments.tsx`
- Test: `src/components/ui/ui.test.tsx`

**Interfaces:**
- Produces: `switchTrack: string`, `switchOption(selected: boolean): string` (class strings).

- [ ] **Step 1: Write the failing test** `"SegmentedTabs and RadioSegments share one look: selected is bg-pill with shadow-pill on a bg-card-raised track"`: render each with two options; expect the group to have classes `bg-card-raised` and `rounded-pill`, the selected button `bg-pill shadow-pill text-text`, the other `text-muted`, and every button `min-h-11`.
- [ ] **Step 2: Run** `npx vitest run src/components/ui/ui.test.tsx -t "share one look"` → FAIL.
- [ ] **Step 3: Implement** `switchStyles.ts` (track: `flex w-full gap-1 rounded-pill bg-card-raised p-1`; option: `min-h-11 flex-1 rounded-pill px-3 text-body font-semibold transition-colors` + selected `bg-pill shadow-pill text-text` / unselected `text-muted hover:text-text`) and use it in both components (keep their roles and keyboard handling).
- [ ] **Step 4: Run** the ui tests → PASS (update the old RadioSegments test that expected `bg-accent`).
- [ ] **Step 5: Commit** `feat(ui): one switch style for tabs and choices`.

### Task 3: pace() and PaceBar

**Files:**
- Modify: `src/lib/calc/budget.ts` (+ export in `src/lib/calc/index.ts`), `src/lib/calc/budget.test.ts`
- Create: `src/components/ui/PaceBar.tsx` (+ export in `ui/index.ts`)
- Test: `src/components/ui/ui.test.tsx`

**Interfaces:**
- Produces: `pace(summary: BudgetSummary, period: Period): { elapsedShare: number; underPacePence: number }` — `elapsedShare` = (days passed incl. today) / period days, in (0, 1]; `underPacePence` = round(pool × share) − spent (negative = ahead of pace).
- Produces: `PaceBar({ percent, markerPercent, state, label, valueText }: { percent: number; markerPercent: number; state: "normal" | "over"; label: string; valueText?: string })`.

- [ ] **Step 1: Failing tests** in budget.test.ts: `pace` on a 30-day period with 12 days left, pool 428623, spent 179203 → `elapsedShare` 19/30, `underPacePence` 92258; pool 0 → `underPacePence` 0 − spent; first day → share 1/30. In ui.test.tsx: `PaceBar` is `role="progressbar"` with `aria-valuenow`, its fill has `bg-linear-to-r from-accent-fg to-accent-2` when normal and `bg-danger-fg` with width 100% when over, the marker sits at `left: markerPercent%`, and the fill has `animate-grow motion-reduce:animate-none`.
- [ ] **Step 2: Run** both files → FAIL.
- [ ] **Step 3: Implement** `pace` with `daysLeft(period, period.start)` as period length; `PaceBar` (h-2.5 track `bg-card-raised`, fill width via `style={{ width: \`${drawn}%\` }}` using `drawnPercent`, marker a 2-wide `bg-text` bar). Add the `grow` keyframes and `--animate-grow` (1100ms cubic-bezier(.34,1.45,.64,1) 200ms both) to `globals.css` `@theme`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: pace calculation and PaceBar`.

### Task 4: BudgetSummaryCard

**Files:**
- Create: `src/components/BudgetSummaryCard.tsx`
- Modify: `src/components/BudgetOverview.tsx` (render it in place of the status row + Gauge card), `src/i18n/messages/en-GB.ts`, `src/i18n/messages/zh-TW.ts`
- Test: `src/components/budget.test.tsx`

**Interfaces:**
- Consumes: `pace`, `PaceBar`, `StatusBadge`, `SafeToSpendInfo`, `Money`.
- Produces: `BudgetSummaryCard({ summary, period, children }: { summary: BudgetSummary; period: Period; children?: ReactNode })` — children render under the figures (carried/adjustment lines).

- [ ] **Step 1: Failing test** `"Budget card: badge and Set new budget at the top, left to spend, pace line, safe per day and next budget in one card"`: expects one card containing the status badge, a link "Set new budget" to `/budget/edit`, "Left to spend", the PaceBar, the text "£922.58 under pace · 12 days left" for the numbers above, "Safe to spend per day" and "Next budget". Over budget: "Over budget by", the bar in danger, and no "under pace" text.
- [ ] **Step 2: Run** `npx vitest run src/components/budget.test.tsx` → FAIL.
- [ ] **Step 3: Implement** strings `budget.underPace(amount)` = "{amount} under pace", `budget.aheadOfPace(amount)` = "{amount} ahead of pace" (zh-TW: "比進度少花 {amount}", "比進度多花 {amount}"), joined with `fmt.daysLeft` by " · ". The "Set new budget" link is a text link in `text-accent-fg`. Safe/Next sit in a two-column `dl` under a `border-t border-border`.
- [ ] **Step 4: Run** the file and the whole suite → PASS. Remove `Gauge` if nothing else uses it (DesignGallery and its test included).
- [ ] **Step 5: Commit** `feat(budget): one summary card with the pace bar`.

### Task 5: Gradient + button and final checks

**Files:**
- Modify: `src/components/Nav.tsx`, its test

- [ ] **Step 1: Failing test**: the add link has `bg-linear-to-br from-accent to-accent-2 text-accent-ink` on phones.
- [ ] **Step 2–4:** implement, run `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` → all pass.
- [ ] **Step 5: Commit** `feat(nav): gradient + button`; push `claude/friendly-pasteur-w17o5g-colours`; open the PR.
