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
| 0029 | Task 0b: how you're paid (R122). `profiles.pay_schedule` (default `monthly_date`), `pay_anchor`, `nonworking_rule`, `holiday_region`; tables `payday_overrides` (owner's RLS) and `bank_holidays` (signed-in read, service_role writes) | Adds constraints `profiles_pay_schedule_check`, `profiles_nonworking_rule_check`, `profiles_holiday_region_check`, `profiles_pay_anchor_check`. **Changes existing profiles:** sets `holiday_region = 'england-and-wales'` on every £ profile and `nonworking_rule` is `'none'` for every profile, existing and new (no budget's dates move) until David decides on R122's `before`; new profiles get England and Wales. `bank_holidays` starts **empty** on hosted: run the job once after deploy (below) |
| 0030 | Task 0b: `private.request_bank_holidays_run()` and the pg_cron job `bank-holidays` (Mondays 03:17 UTC) that POSTs to `/api/cron/bank-holidays` with the Vault's `app_url` and `cron_secret` (the same two secrets as the recurring job) | none |
| 0031 | Task 0b: Remove from budget (R138). `categories.removed_from` (null = in budgets), `remove_category_from_budget`, `undo_remove_category_from_budget`, trigger `allocations_bring_back_category` (clears `removed_from` when the category gets an allocation again) | **Replaces `renew_period(date, date)`**: it no longer copies a removed category into a new budget. The 0005 `remove_from_budget` stays until Task 8c moves the screens off it |
| 0032 | Task 0b: a trip cost and its expense (R134). `trip_costs.transaction_id` with fkey `(transaction_id, user_id)` → `transactions` `on delete set null`, unique `(transaction_id, user_id)`; `mark_trip_cost_paid` | none |

Add each new migration here as it lands, noting any constraint or function it changes or drops.

## After
1. Deploy the app from the same commit.
1. Fill `bank_holidays` (0029): `curl -X POST -H "Authorization: Bearer $CRON_SECRET" <app_url>/api/cron/bank-holidays` should answer `{"saved": …}` with a number over 0. Until then paydays move for weekends only.
2. Check Budget, Expenses and a trip load for a real account.
