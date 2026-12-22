# Release checklist

Migration `0021_add_to_fund.sql` belongs to the live app (PR #28, merged 20 Dec). It is already on the hosted project: David ran it on 21 Dec, so hosted has 0001–0021. Don't run it again. The redesign's migrations, renumbered on 21 Dec to make room for it, are `0022` onwards and stay **local only** until release. They go live together, in order, with the app deploy, after David takes a data backup.

## Before
1. David takes the data backup (schema and data dumps; keep `backup-data.sql` out of git, it holds real financial data).
2. Confirm the main branch's checks are all green.

## Migrations, in order
| # | What it does | Changes or drops |
|---|---|---|
| 0021 | **Live (PR #28):** `add_to_fund`, carry reason `to_fund` | Drops and re-adds `carry_adjustments_reason_check`; adds `carry_adjustments_to_fund_check` · **already on hosted (run by David, 21 Dec)**: skip it |
| 0022 (was 0021) | Leftover split and undo: `fund_movement_id` column, fkey and indexes, `record_leftover_split`, `undo_leftover` | **Drops constraint `leftover_movements_user_id_period_id_key`** |
| 0023 (was 0022) | `cover_overspend` | none |
| 0024 (was 0023) | Replaces `cover_overspend`: refuses trip funds, PT423 for an unknown category | Replaces a function |
| 0025 (was 0024) | `budget_periods.closed_unreviewed` (default false), `close_older_reviews(p_today)`, late-change trigger function replaced | Replaces a trigger function |
| 0026 (was 0025) | Six currencies (GBP, EUR, USD, TWD, JPY, NGN) | **Drops and re-adds `profiles_currency_check`** |
| 0027 (was 0026) | `undo_leftover` refuses closed budgets (PT423) | Replaces a function |
| 0028 (was 0027) | `recurring_rules.made_from_suggestion` (default false), `undo_make_recurring`, `save_recurring_rule`, `delete_recurring_rule` | **Drops `create_recurring_rule(text, uuid, text, date, bigint, uuid, uuid[])`** and recreates it with `p_made_from_suggestion` |
| 0029 | Task 0b: how you're paid (R122). `profiles.pay_schedule` (default `monthly_date`), `pay_anchor`, `nonworking_rule`, `holiday_region`; tables `payday_overrides` (owner's RLS) and `bank_holidays` (signed-in read, service_role writes) | Adds constraints `profiles_pay_schedule_check`, `profiles_nonworking_rule_check`, `profiles_holiday_region_check`, `profiles_pay_anchor_check`. **Changes every profile's payday rule:** `nonworking_rule` is `'before'` for every profile, existing and new (David, 21 Dec: "Everyone at release"), so from release a payday on a weekend or bank holiday moves to the working day before. **Existing budgets keep their stored dates:** the app never contradicts a stored `budget_periods` row, so the budget each user is in runs to its stored end, and the new rule applies from the next budget created (paid on the 24th, the one from 24 Dec 2026 ends Thu 21 Jan 2027, not Sat 23 Jan). Also sets `holiday_region = 'england-and-wales'` on every £ profile; new profiles get England and Wales. `bank_holidays` starts **empty** on hosted: run the job once after deploy (below) |
| 0030 | Task 0b: `private.request_bank_holidays_run()` and the pg_cron job `bank-holidays` (Mondays 03:17 UTC) that POSTs to `/api/cron/bank-holidays` with the Vault's `app_url` and `cron_secret` (the same two secrets as the recurring job) | none |
| 0031 | Task 0b: Remove from budget (R138). `categories.removed_from` (null = in budgets), `remove_category_from_budget`, `undo_remove_category_from_budget`, trigger `allocations_bring_back_category` (clears `removed_from` when the category gets an allocation again) | **Replaces `renew_period(date, date)`**: it no longer copies a removed category into a new budget. The 0005 `remove_from_budget` stays until Task 8c moves the screens off it |
| 0032 | Task 0b: a trip cost and its expense (R134). `trip_costs.transaction_id` with fkey `(transaction_id, user_id)` → `transactions` `on delete set null`, unique `(transaction_id, user_id)`; `mark_trip_cost_paid` | none |
| 0033 | Task 0b: onboarding's first budget may start on a moved payday (R122). Adds `private.is_payday(date, text, int, date, text, text, jsonb)`, the payday rule in SQL (a test compares it with `src/lib/calc/payday.ts` on every day of 2026–27) | **Replaces `complete_onboarding(int, date, date, bigint, bigint, jsonb, jsonb)`** (0004): same signature, grants and errors, but the start must be a payday the profile's settings give (the rule, the region's bank holidays, months paid on another day), and the unmoved date is refused when the rule moves it. Without it onboarding fails on any day the payday moves. **The live app refuses onboarding with it on those days** until the new app is deployed: run the migrations and the deploy back to back (After) |
| 0034 | Task 0b: the next budget ends where the pay settings say (R122) | **Replaces `private.edit_targets(uuid, date, text)`** (0005): instead of a 31-day limit, the next budget's end must be the day before the first payday after its start (`private.is_payday`), or the day before a stored budget. Moved paydays and late months make budgets over 31 days (24 Dec 2026 to 27 Jan 2027 paid on the 28th; 1 Dec to 14 Jan paid on the 1st with January on the 15th). Without it editing the next budget fails on those |
| 0035 | Task 8c: Move money into one category (D13o) and its Undo (D1m). Table `category_moves` (owner's RLS), `budget_periods.short_seen_at` (R113's roll), `move_money_to_category(uuid, date, uuid, jsonb)`, `undo_move_money_to_category(uuid)` | none. carry_adjustments stay select/insert only: Undo of a savings part deletes the fund's withdrawal and writes a balancing `to_fund` line. Undo refuses (PT409) once the move's budget is reviewed or closed (as 0027 does for `undo_leftover`). **Edited in place before release** (local only): a local database with an earlier 0035 needs `npx supabase db reset` |
| 0036 | Task 10b: Repeat on a saved expense (B10, B10q). `set_expense_repeat(uuid, text, date)`: makes a recurring payment from a saved expense, starts its schedule again from that payment at a new frequency, or ends it ("Never", as of yesterday like `delete_recurring_rule`) | none |
| 0037 | Task 10b: delete an expense with no confirm, then Undo (B1d, R131). `delete_expense(uuid)` returns what Undo needs; `undo_delete_expense(jsonb)` puts it back with its id, cash parts and trip cost links, or refuses (PT409) | none |
| 0038 | Task 10b: a manual expense counts as the recurring payment it matches (C2n, R133). `count_as_recurring_payment(uuid, uuid, date)` links the expense to the rule and skips that due date; names match with all whitespace (tabs, NBSP) as one space, as the form does | none |

Add each new migration here as it lands, noting any constraint or function it changes or drops.

## After
Do these back to back with the migrations, without a gap:
1. Deploy the app from the same commit, straight after the migrations. Between 0033 and the deploy, the live app's onboarding sends the unmoved start day, which 0033 refuses on days the payday moves.
2. Fill `bank_holidays` (0029) straight after the deploy: `curl -X POST -H "Authorization: Bearer $CRON_SECRET" <app_url>/api/cron/bank-holidays` should answer `{"saved": …}` with a number over 0. Until then paydays move for weekends only, and a budget created in that gap (a new budget on payday, an edit to the next one) is stored with those dates for good.
3. Check Budget, Expenses and a trip load for a real account.

What users will see change: budgets already stored keep their dates. Missed budgets, gaps in a user's history where no budget was stored, are worked out under the new payday rule, so their dates in Expenses' period view can shift by a few days (nothing else reads them).
