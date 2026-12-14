# Step 4: Debts tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Debts become their own Budget tab: what you owe, debt by debt, brought down by ordinary expenses linked to a debt.

**Architecture:** New `debts` table (migration 0018). A payment is an expense with `transactions.debt_id`; left to pay = owed − linked expenses, worked out in `calc`. Recurring rules can carry `debt_id`, copied onto each instalment by `generateDue`. UI mirrors the Saving tab (step 3): row list with ⋯ menu, a debt screen, Add/Edit debt reusing `LookPickers`.

**Tech Stack:** Next.js App Router, Supabase (RLS), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-steps2-5-design.md` § Step 4 (boards 14–14f).

## Global Constraints
- Migration 0018 is tested locally only; never applied to the live database.
- Nothing is moved from the existing "Debts repayment" fund or Debts category; the PR lists a suggested tidy-up.
- Copy goes through the UX copy rules (`docs/design-system-rules.md`): "Left to pay", "Paid off", "Which debt?".
- Dividers only between rows; colours resolved once with `categorySeries`.

## Review Focus
1. Paying more than is owed: left never shows below £0 and the debt moves to Paid off.
2. Deleting a debt keeps its payments as normal expenses (debt_id set null).
3. Editing an expense to "None" unlinks it; changing category away from Debts keeps the link only if a debt is still picked.
4. A recurring payment linked to a debt: every generated instalment carries the debt.
5. Another user's debt id is refused (RLS + composite foreign key).

### Task 1: Database and data layer
**Files:** Create `supabase/migrations/0018_debts.sql`, `src/lib/data/debts.ts`, `src/lib/data/debts.db.test.ts`, `src/lib/calc/debts.ts` (+ test). Modify `src/db/database.types.ts`, `src/lib/data/recurring.ts` (generateDue copies `debt_id`; `RecurringItem.debt`).
**Interfaces (produces):**
- calc: `debtLeft(owedPence, paidPence): number` (≥ 0), `debtPercent(owed, paid): number`, `payoffMonth(leftPence, monthlyPence, today): YearMonth | null`.
- data: `DebtView { id, name, icon, colour, owedPence, paidPence, leftPence, percent, payBy, monthlyPence, payments: { id, name, date, amountPence }[], ruleIds: string[] }`, `DebtsView { debts, cleared }`, `loadDebts(db)`, `createDebt(db, DebtInput)`, `updateDebt(db, id, DebtInput)`, `deleteDebt(db, id)`, `adjustDebt(db, id, leftPence)`, `linkExpenseToDebt(db, txnId, debtId | null)`.
- Tests: create + list; £40 linked expense lowers left by £40 once; delete keeps the expense; other user's debt refused; adjust sets left; generated instalment carries debt_id.

### Task 2: Debts tab, debt screen, Add/Edit debt
**Files:** Create `src/components/DebtsTab.tsx`, `DebtScreen.tsx`, `DebtForm.tsx`, `src/lib/validation/debts.ts`, `src/app/(app)/budget/debtActions.ts`, pages `budget/debts/new`, `budget/debts/[debtId]`, `budget/debts/[debtId]/edit`, `budget/debts/load.ts`. Modify `BudgetTabs.tsx` (third tab, `?tab=debts`), `BudgetOverview.tsx`, `BudgetContent.tsx`, i18n en-GB + zh-TW.
- Tests: tab shows total left, rows, empty state, Paid off list; ⋯ menu items Log a payment / Adjust balance / Edit; form validates name and amount; Adjust balance sheet.

### Task 3: "Which debt?" on the Add form, recurring line
**Files:** Modify `ExpenseForm.tsx` (debt chips when the category reads as debts, or a debt is preset via `?debt=`), expense actions (link after save; with Repeat also link the rule), `NewExpenseContent.tsx`, `RecurringList.tsx` (line "Pays off a debt: £80 left").
- Tests: chips appear for the Debts category; hint text; saving passes the debt; recurring row line.

### Task 4: Layout check and PR
- e2e: Debts tab, debt screen, new debt; screenshots reviewed; full suite, tsc, eslint, build.
