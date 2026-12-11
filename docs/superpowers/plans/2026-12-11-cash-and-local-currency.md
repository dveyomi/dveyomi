# Cash and Local Currency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cash pots per currency, filled by withdrawals with their own rate. Cash expenses are entered in the local currency and priced oldest withdrawal first. Every expense is marked Card or Cash.

**Architecture:**
- **Database.** The pricing rules live in the database (migration 0016, functions run as the signed-in user). This keeps them in one transaction with row locks and makes them the authority.
- **Client.** A pure TypeScript copy of the oldest-first calculation drives the form's preview only.
- **Everything else** reads the new columns and tables through the existing data layer.

**Tech Stack:**
- Next.js 16 App Router, React 19, Tailwind v4 tokens
- Supabase Postgres with RLS
- Vitest (jsdom), Vitest database tests against the local stack

**Spec:** `docs/superpowers/specs/2026-12-11-cash-and-local-currency-design.md`

## Global Constraints

- **Amounts.** Every amount is integer hundredths. Local currencies with 0 decimals are entered whole and stored ×100. Currencies with more than 2 decimals are not offered.
- **Limits.** Local amount: 1 to 10,000,000,000 hundredths. Home amount: 1 to 1,000,000,000.
- **Home currency** is the profile currency (GBP or TWD), formatted with the existing `fmt` helpers.
- **Copy.** Every new string goes in `src/i18n/messages/en-GB.ts` and `zh-TW.ts`. The key-parity test must pass.
- **Rate display:** `£1 = 45.45 THB`, local units per one home unit, 2 decimals.
- **Never re-priced.** Only saving that expense, through `save_expense`, may change a cash expense's `amount_pence`.
- **Client boundary.** No server file calls a lowercase export of a `"use client"` module. `src/i18n/clientBoundary.test.ts` checks this.
- **No Prettier.** The repo has no config, so don't run it.

## Review Focus

1. **Split spend across two withdrawals with rounding.** A fully used withdrawal's parts must add up exactly to its `home_amount`.
2. **Editing a cash expense when its withdrawal was emptied by a later spend.** It re-prices only itself and never errors falsely: it frees its own parts first.
3. **Concurrent saves in two tabs.** The `for update` lock on the currency's withdrawals stops the same cash being spent twice.
4. **Card ↔ Cash switch on edit.** The parts are removed when switching to card. The fund and repeat rules apply.
5. **0-decimal currencies (JPY).** Parsing "1,500" must store 150000, and display must show "¥1,500".

---

### Task 1: Database: migration 0016, types, export

**Files:**
- Create:
  - `supabase/migrations/0016_cash.sql`
  - `src/lib/data/cash.db.test.ts`
- Modify:
  - `src/db/database.types.ts`: new tables and columns, function args
  - `src/lib/data/account.ts`: TABLE_ORDER gets `cash_withdrawals` before `transactions`, `cash_spends` after
  - `src/db/seedEveryTable.ts`

**Interfaces (SQL):**
- `cash_withdrawals`:
  - `id uuid pk`, `user_id uuid default auth.uid() not null`, `date date not null`
  - `currency text check (currency ~ '^[A-Z]{3}$')`
  - `local_amount bigint check 1..1e10`, `home_amount bigint check 1..1e9`
  - `written_off bigint not null default 0 check (written_off between 0 and local_amount)`
  - `note text check (char_length(note) <= 100)`, `created_at timestamptz default now()`
  - `unique(id, user_id)`
  - RLS: own rows only, for all four commands, like `trips` in 0002
- `transactions` gains:
  - `paid_with text not null default 'card' check in ('card','cash')`
  - `cash_currency text`, `cash_amount bigint`
  - check: `(paid_with='cash') = (cash_currency is not null and cash_amount is not null)`
  - check: `paid_with='card' or (fund_id is null and recurring_rule_id is null)`
- `cash_spends`:
  - `(user_id, transaction_id, withdrawal_id) pk (transaction_id, withdrawal_id)`
  - `local_amount bigint > 0`, `home_amount bigint >= 0`
  - `fk (transaction_id,user_id) → transactions on delete cascade`
  - `fk (withdrawal_id,user_id) → cash_withdrawals on delete restrict`
  - RLS: select own. Writes only through the functions: no insert, update or delete grant to authenticated.
- Functions:
  - `save_cash_withdrawal(p_id uuid, p_date date, p_currency text, p_local bigint, p_home bigint, p_note text) returns uuid`
    - Raises `PT410` when it changes date, currency or amounts on a withdrawal with spends or `written_off > 0`.
  - `delete_cash_withdrawal(p_id uuid)`: raises `PT410` the same way.
  - `save_expense(..., p_paid_with text default 'card', p_cash_currency text default null, p_cash_amount bigint default null)`
    - Drop and recreate the 0009 signature with these 3 added.
    - Cash path: lock the currency's withdrawals `for update`, delete this expense's spends, allocate oldest first by `(date, created_at, id)`, then write the spends and `amount_pence = greatest(1, sum(home))`.
    - Not enough cash raises `PT411` with `detail` set to the cash left in hundredths.
    - Card path: deletes any spends and clears the cash columns.
  - `close_cash(p_currency text, p_how text, p_category_id uuid, p_home_received bigint, p_today date) returns void`
    - `spent`: one cash expense "Cash spent, not logged" (name passed from the client is not needed; fixed English name kept short) for everything left.
    - `exchanged`: sets `written_off = local_amount - spent` on each open withdrawal. A loss of more than 0 becomes a card expense "Currency exchange" in the category.
    - Nothing left raises `PT412`.
  - **Part pricing:** a part that empties its withdrawal gets `home_amount - home already used`. Any other part gets `round(part * home / local)`.

- [ ] **Step 1: Write the database tests in `cash.db.test.ts`**
  - withdrawal create, edit, delete
  - cash spend priced: 200 of 5000 THB for 11000 pence → 440
  - split across 2 withdrawals: 4900 left of A, then B; the totals are exact
  - not enough cash → `NotEnoughCashError(leftHundredths)`
  - edit frees then re-allocates
  - delete returns the cash
  - a used withdrawal refuses an amount change and deletion
  - a later withdrawal doesn't re-price earlier spends
  - card ↔ cash switch
  - `close_cash` spent and exchanged, loss and gain
  - another user can't see or use them
- [ ] **Step 2: Run the tests.** Run `npx supabase db reset`, then `npm run test:db -- cash`. Expected: FAIL (no migration).
- [ ] **Step 3: Write `0016_cash.sql`, update the types, TABLE_ORDER and the seed.**
- [ ] **Step 4: Reset and run again.** Expected: PASS. Then run `npm run test:db`; the whole suite must pass, including export, RLS and every-table seed.
- [ ] **Step 5: Commit.**

### Task 2: Pure calc and currency helpers

**Files:**
- Create:
  - `src/lib/calc/cash.ts` (re-exported from `src/lib/calc/index.ts`)
  - `src/lib/calc/cash.test.ts`
  - `src/lib/cashCurrency.ts`
  - `src/lib/cashCurrency.test.ts`

**Interfaces:**
- `type CashSource = { id: string; date: IsoDate; createdAt: string; localAmount: number; homeAmount: number; leftLocal: number; leftHome: number }`
- `allocateCash(sources: CashSource[], local: number): { parts: { withdrawalId: string; local: number; home: number }[]; home: number } | { short: number }`
  - Same order and rounding as SQL.
  - `short` = local still needed.
- `rateText(local: number, home: number): string`: local units per home unit, 2 decimals ("45.45").
- `cashCurrencyOptions(locale: Locale, home: CurrencyCode): { code: string; name: string }[]`
  - Sorted by name, home currency first.
  - Excludes currencies with more than 2 decimals.
- `currencyDecimals(code: string): 0 | 2`
- `formatLocal(hundredths: number, code: string, locale: Locale): string`: `Intl` with narrowSymbol, for example "฿200" or "THB 200" as Intl gives.
- `parseLocal(text: string, code: string): number | null`: positive hundredths, whole units for 0 decimals.

- [ ] **Step 1: Tests**
  - `allocateCash`: single part; split with exact remainder; short
  - `rateText(500000, 11000)` → "45.45"
  - JPY parse "1,500" → 150000, and format
  - KWD excluded
  - THB name in en and zh
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit.**

### Task 3: Data layer

**Files:**
- Create:
  - `src/lib/data/cash.ts`
  - extend `cash.db.test.ts`
- Modify:
  - `src/lib/data/transactions.ts`: `saveExpense` sends `p_paid_with`, `p_cash_currency`, `p_cash_amount`; maps `PT411` to `NotEnoughCashError`; `loadTransaction` returns `paidWith`, `cash`, `cashParts`
  - `src/lib/data/expenses.ts`: `ExpenseTxn` gains `paidWith`, `cashCurrency`, `cashAmount`
  - `src/i18n/errors.ts`: localize the new errors

**Interfaces:**
- `loadCashView(supabase: Db): Promise<CashView>`
  - `CashView = { pots: CashPot[] }`
  - `CashPot = { currency; leftLocal; leftHome; withdrawals: (CashSource & { note: string|null; used: boolean })[]; spends: { id; name; date; local; home }[] }`
  - Pots are ordered by latest withdrawal.
- `saveCashWithdrawal(supabase, id|null, input: WithdrawalInput): Promise<string>`
  - `WithdrawalInput = { date; currency; localAmount; homeAmount; note? }`
- `deleteCashWithdrawal(supabase, id)`
- `closeCash(supabase, input: { currency; how: "spent"|"exchanged"; categoryId; homeReceived?; today })`
- Errors:
  - `NotEnoughCashError { left: number; currency: string }`
  - `WithdrawalUsedError`
  - `NoCashLeftError`

- [ ] **Steps:** test (load view shapes; save expense with cash through `saveExpense`) → fail → implement → pass → commit.

### Task 4: Cash screens

**Files:**
- Create:
  - `src/app/(app)/expenses/cash/{page.tsx,CashContent.tsx,actions.ts}`
  - `src/app/(app)/expenses/cash/new/page.tsx`
  - `src/app/(app)/expenses/cash/[id]/page.tsx`
  - `src/components/CashPots.tsx`
  - `src/components/WithdrawalForm.tsx`
  - `src/components/LeftoverCashSheet.tsx`
  - `src/components/cash.test.tsx`
  - `src/lib/validation/cash.ts` (+ test)
- Modify:
  - `src/components/ExpensesOverview.tsx`: header link "Cash", icon `wallet`
  - both dictionaries: a new `cash` namespace

**Behaviour (spec "Seeing cash" and "Leftover cash"):**
- Pot card: "{left} left · cost {home}".
- Withdrawal row: "{date} · {local} for {home} · £1 = {rate} · {left} left", linking to its edit page.
- WithdrawalForm:
  - currency select, default the latest pot, else home
  - when the currency isn't home: "You got" (local) and "Your bank charged" (home), with a live rate line
  - when it's home: a single amount
  - a used withdrawal: amount fields disabled and the note "Some of this cash is already spent, so only the note can change."
- LeftoverCashSheet: two radio cards; category select; home received when exchanged.

- [ ] **Steps:**
  1. component tests: pot text; form rate line; used lock; sheet sends the right input; validation tests
  2. run, expect FAIL
  3. implement
  4. run, expect PASS
  5. commit

### Task 5: Expense form, Paid with

**Files:**
- Modify:
  - `src/components/ExpenseForm.tsx`
  - `src/lib/validation/expense.ts`: `ExpenseInput.paidWith: "card"|"cash"`; `cash?: { currency; amount }`. Cash makes `amountPence` unused, and requires no fund and no repeat.
  - `src/app/(app)/expenses/actions.ts`: `NotEnoughCashError` → field "amount"
  - `src/app/(app)/expenses/new` and `[id]` pages: pass `cashSources` (from `loadCashView`) and the initial cash values
  - `src/components/ExpenseForm.test.tsx`
  - `src/lib/validation/expense.test.ts`

**Behaviour:**
- `RadioSegments` "Paid with" (Card, Cash) under the amount.
- Cash shows the currency select plus the local AmountInput, and a preview from `allocateCash` over the sources. On edit, the sources include this expense's own parts added back.
- With no cash: "No cash to spend yet" and a link to `/expenses/cash/new`.
- The fund and repeat rows are hidden for cash.

- [ ] **Steps:**
  1. tests: preview text; split preview; hides fund and repeat; sends paidWith and cash; the server error shows on the amount
  2. run, expect FAIL
  3. implement
  4. run, expect PASS
  5. commit

### Task 6: Showing Card and Cash

**Files:**
- Modify:
  - `src/components/TransactionList.tsx`: `expenseSubtitle` appends " · Cash {local}"
  - `src/components/Analytics.tsx`: TransactionsPanel gets a "Paid with" select
  - `src/components/TripSummary.tsx` and its data: "Card {x} · Cash {y}", plus "Cash left: …" for pots in the trip's currencies
  - tests in `expenses.test.tsx` and `trips.test.tsx`

- [ ] **Steps:** tests → fail → implement → pass → commit.

### Task 7: Import, ATM rows start unticked

**Files:**
- Modify:
  - the import duplicate logic (`src/lib/import/*`), and `ImportWizard.tsx` for the hint
  - `src/components/import.test.tsx`

**Behaviour:** `/\b(atm|cash withdrawal|cash machine)\b/i` on the name starts the row unticked, with the hint "Looks like a cash withdrawal: add it under Cash with what you got".

- [ ] **Steps:** test → fail → implement → pass → commit.

### Task 8: Verify and review

- [ ] Run each check:
  - `npm test`
  - `npm run lint`
  - `npx tsc --noEmit`
  - `npm run test:db`
  - `npm run build`
- [ ] Final whole-branch review, then fix Critical and Important findings with tests.
- [ ] Push and open the pull request. The live migration is applied only after the user merges and agrees.
