-- Task 10b: Repeat on a saved expense (B10, B10q; David, 21 Dec). save_expense takes Repeat on a new
-- expense only; this sets, changes or removes it on one already saved.
--
-- Security invoker (RLS applies to every statement), empty search_path, signed-in users only, the
-- caller's rows only. Not called by a trigger.
-- Errors: 42501 not signed in; 22023 malformed input, a today more than a day from the database's, or a
-- cash expense; P0002 the expense is not the caller's (or is gone).

-- set_expense_repeat ----------------------------------------------------------
-- p_repeat a frequency:
--   an expense with no recurring payment: one is made from it (its name, category, fund and debt; its
--     date as the anchor, its amount as the first price) and the expense becomes its first payment,
--     with nothing generated past it;
--   a payment whose recurring payment has another frequency, or has ended: its schedule starts again
--     from this payment's date at the new frequency (later skips go, an end is cleared). Payments
--     already added stay, and none is added again up to the last day already generated;
--   the same frequency, still running: nothing changes.
-- p_repeat null ("Never"): a running recurring payment ends as deleting one does (0028): on the latest of
--   this payment's date, the last day generated and yesterday (p_today - 1). The payments already added
--   stay, one due before today and not yet added was paid and is still added, and none comes from today
--   on; a pause is cleared. An expense that doesn't repeat is left as it is.
create function public.set_expense_repeat(p_id uuid, p_repeat text, p_today date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_txn public.transactions%rowtype;
  v_rule public.recurring_rules%rowtype;
  v_rule_id uuid;
begin
  if uid is null then
    raise exception 'set_expense_repeat: not signed in' using errcode = '42501';
  end if;
  if p_today is null or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'set_expense_repeat: today must be within a day of the server''s date' using errcode = '22023';
  end if;
  if p_repeat is not null and p_repeat not in ('weekly', 'fortnightly', 'monthly', 'quarterly', 'annually') then
    raise exception 'set_expense_repeat: repeat is weekly, fortnightly, monthly, quarterly, annually or null'
      using errcode = '22023';
  end if;

  select * into v_txn from public.transactions where id = p_id and user_id = uid for update;
  if not found then
    raise exception 'set_expense_repeat: no such expense' using errcode = 'P0002';
  end if;

  if v_txn.recurring_rule_id is null then
    if p_repeat is null then
      return;
    end if;
    if v_txn.paid_with = 'cash' then
      raise exception 'set_expense_repeat: a recurring payment is paid by card' using errcode = '22023';
    end if;
    insert into public.recurring_rules (user_id, name, category_id, fund_id, debt_id, frequency, anchor_date, generated_through)
    values (uid, left(v_txn.name, 50), v_txn.category_id, v_txn.fund_id, v_txn.debt_id, p_repeat, v_txn.date, v_txn.date)
    returning id into v_rule_id;
    insert into public.recurring_prices (user_id, rule_id, effective_from, amount_pence)
    values (uid, v_rule_id, v_txn.date, v_txn.amount_pence);
    update public.transactions set recurring_rule_id = v_rule_id where id = p_id and user_id = uid;
    return;
  end if;

  select * into v_rule from public.recurring_rules where id = v_txn.recurring_rule_id and user_id = uid for update;

  if p_repeat is null then
    if v_rule.end_date is not null then
      return;
    end if;
    update public.recurring_rules
    set end_date = greatest(v_rule.anchor_date, v_txn.date, coalesce(v_rule.generated_through, v_rule.anchor_date), p_today - 1),
        paused_until = null
    where id = v_rule.id and user_id = uid;
    return;
  end if;

  if v_rule.frequency = p_repeat and v_rule.end_date is null then
    return;
  end if;
  update public.recurring_rules
  set frequency = p_repeat,
      anchor_date = v_txn.date,
      end_date = null,
      paused_until = null,
      generated_through = greatest(v_txn.date, coalesce(v_rule.generated_through, v_txn.date)),
      -- Skips on the old schedule from the new start on would catch the new one by chance.
      skipped_dates = array(select d from unnest(v_rule.skipped_dates) as d where d < v_txn.date order by d)
  where id = v_rule.id and user_id = uid;
  -- The schedule needs a price on its new anchor: this payment's amount, unless one already holds there.
  if not exists (select 1 from public.recurring_prices
                 where user_id = uid and rule_id = v_rule.id and effective_from <= v_txn.date) then
    insert into public.recurring_prices (user_id, rule_id, effective_from, amount_pence)
    values (uid, v_rule.id, v_txn.date, v_txn.amount_pence);
  end if;
end;
$$;

revoke execute on function public.set_expense_repeat(uuid, text, date) from public, anon;
grant execute on function public.set_expense_repeat(uuid, text, date) to authenticated;
