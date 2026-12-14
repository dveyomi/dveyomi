# Step 3: Saving tab restyle — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Funds look and work like spending categories: icon, colour, progress bar, a ⋯ menu, their own screen, and Add fund that mirrors Add category.

**Spec:** `docs/superpowers/specs/2026-12-13-steps2-5-design.md` § Step 3; boards 13 (Funds), 13b (FundsMenu), 13c (FundDetail), 13e (NewFund).

## Global Constraints
- Migration 0017 is written and tested locally only; never applied to the live database without David's yes.
- Icons from the one Lucide set, never emoji. Colours are the category palette (`Series`, stored as a string like categories).
- The monthly line is (target − saved) ÷ months to go, rounded up to the pound; hidden without a target date or once reached.
- Follow `docs/design-system-rules.md`; words in both languages.

## Review Focus
1. A fund with no target shows "No target" and no bar fill; with a target but no date, "No date" and no monthly line.
2. A target date this month or past: months to go is at least 1; a reached target shows no monthly line.
3. Existing funds get a colour each (name order) from the migration, and an icon from the name at display time.
4. The ⋯ menu's actions still open the existing Add money / Withdraw / Move / Edit flows.
5. A balance below zero (spending paid from the fund) shows as a negative amount, bar empty.

### Task 1: Migration 0017 and data
- `supabase/migrations/0017_fund_looks.sql`: `funds.icon text`, `funds.colour text`, `funds.kind text not null default 'saving' check (kind in ('saving','trip'))`; backfill `colour` per user in name order cycling 1..8.
- `FundView` gains `icon: string | null; colour: string | null; kind: "saving" | "trip"`; `FundDetails` gains optional `icon`, `colour`; `saveFund` stores them.
- Tests: db test for the backfill and saving icon/colour; validation test rejects an unknown icon or colour.

### Task 2: Calc: monthly amount to reach a target
- `monthlyToTarget(targetPence, savedPence, today, targetDate): number | null` in `src/lib/calc/funds.ts`.
- Tests: £2,000 target, £1,240 saved, 13 Dec 2026 → June 2027 = 6 months → £126.67 → £127 (12700); reached → null; no date → null; past date → months = 1.

### Task 3: Saving tab
- Summary card "Saved in your funds" + this budget's waiting prompt; "Funds" heading with "Add fund"; group "Saving towards" with its total; one row per fund (avatar, name, amount, colour bar, "62% of £2,000", right "by Jun 2027" / "No date"); ⋯ menu Add money, Withdraw, Move to another fund, Edit; tapping the row opens the fund screen.
- Tests in `src/components/budget.test.tsx` / a new `savingTab.test.tsx`.

### Task 4: Fund screen and Add / Edit fund
- `/budget/funds/[fundId]`: name, Saved amount, progress card, "Put in about £X a month to get there by June 2027", Add money / Withdraw, Money in and out.
- `/budget/funds/new` and `/budget/funds/[fundId]/edit`: `FundForm` mirroring `CategoryForm` (icon from the name, tap to change; name; colour; target; by; the monthly line).
- Tests for both.

### Task 5: Verify and open the pull request (base: step 2 branch).
