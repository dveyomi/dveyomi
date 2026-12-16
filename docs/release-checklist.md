# Release checklist

Migrations 0021 onwards are **local only** until release. They go live together, in order, with the app deploy, after David takes a data backup.

## Before
1. David takes the data backup (schema and data dumps; keep `backup-data.sql` out of git, it holds real financial data).
2. Confirm the main branch's checks are all green.

## Migrations, in order
| # | What it does | Changes or drops |
|---|---|---|
| 0021 | Leftover split and undo: `fund_movement_id` column, fkey and indexes, `record_leftover_split`, `undo_leftover` | **Drops constraint `leftover_movements_user_id_period_id_key`** |
| 0022 | `cover_overspend` | none |
| 0023 | Replaces `cover_overspend`: refuses trip funds, PT423 for an unknown category | Replaces a function |
| 0024 | `budget_periods.closed_unreviewed` (default false), `close_older_reviews(p_today)`, late-change trigger function replaced | Replaces a trigger function |
| 0025 | Six currencies (GBP, EUR, USD, TWD, JPY, NGN) | **Drops and re-adds `profiles_currency_check`** |
| 0026 | `undo_leftover` refuses closed budgets (PT423) | Replaces a function |
| 0027 | `recurring_rules.made_from_suggestion` (default false), `undo_make_recurring`, `save_recurring_rule`, `delete_recurring_rule` | **Drops `create_recurring_rule(text, uuid, text, date, bigint, uuid, uuid[])`** and recreates it with `p_made_from_suggestion` |

Add each new migration here as it lands, noting any constraint or function it changes or drops.

## After
1. Deploy the app from the same commit.
2. Check Budget, Expenses and a trip load for a real account.
