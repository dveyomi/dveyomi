-- Task 10b: a manual expense counts as the recurring payment it matches (C2n, R133; Review focus 4).
--
-- Security invoker (RLS applies to every statement), empty search_path, signed-in users only, the
-- caller's rows only. Not called by a trigger.
-- Errors: 42501 not signed in; 22023 malformed input; PT409 it isn't that payment (see below).

-- count_as_recurring_payment ------------------------------------------------------
-- Saves the caller's manual expense p_transaction_id as the payment of p_rule_id due on p_due_date: the
-- expense is linked to the rule and that date is skipped, so the recurring job never adds it and it
-- leaves Coming up. The match is the app's (src/lib/calc/upcoming.ts matchingPayment) checked again here:
-- the same name (case and spacing aside), an amount within 10% of the price on that date, the expense
-- dated within 2 days of it, card, not yet a recurring payment; the rule running and that date not yet
-- added or skipped. PT409, changing nothing, when any of that isn't so.
create function public.count_as_recurring_payment(p_transaction_id uuid, p_rule_id uuid, p_due_date date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_txn public.transactions%rowtype;
  v_rule public.recurring_rules%rowtype;
  v_price bigint;
begin
  if uid is null then
    raise exception 'count_as_recurring_payment: not signed in' using errcode = '42501';
  end if;
  if p_transaction_id is null or p_rule_id is null or p_due_date is null then
    raise exception 'count_as_recurring_payment: an expense, a payment and its due date are needed' using errcode = '22023';
  end if;

  select * into v_txn from public.transactions where id = p_transaction_id and user_id = uid for update;
  select * into v_rule from public.recurring_rules where id = p_rule_id and user_id = uid for update;
  select amount_pence into v_price from public.recurring_prices
  where user_id = uid and rule_id = p_rule_id and effective_from <= p_due_date
  order by effective_from desc limit 1;

  if v_txn.id is null or v_rule.id is null or v_price is null
     or v_txn.recurring_rule_id is not null or v_txn.paid_with <> 'card'
     -- The name key as nameKey (src/lib/calc/recurring.ts) has it: every kind of JS \s, tab and NBSP too.
     or lower(btrim(regexp_replace(v_txn.name, '[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+', ' ', 'g'))) <> lower(btrim(regexp_replace(v_rule.name, '[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+', ' ', 'g')))
     or abs(v_txn.amount_pence - v_price) * 10 > v_price
     or abs(v_txn.date - p_due_date) > 2
     or p_due_date < v_rule.anchor_date
     or (v_rule.end_date is not null and p_due_date > v_rule.end_date)
     or (v_rule.generated_through is not null and p_due_date <= v_rule.generated_through)
     or p_due_date = any (v_rule.skipped_dates)
     or exists (select 1 from public.transactions
                where user_id = uid and recurring_rule_id = p_rule_id and date = v_txn.date) then
    raise exception 'count_as_recurring_payment: this expense is not that payment' using errcode = 'PT409';
  end if;

  update public.transactions set recurring_rule_id = p_rule_id where id = p_transaction_id and user_id = uid;
  update public.recurring_rules
  set skipped_dates = array(select d from unnest(v_rule.skipped_dates || p_due_date) as d order by d)
  where id = p_rule_id and user_id = uid;
end;
$$;

revoke execute on function public.count_as_recurring_payment(uuid, uuid, date) from public, anon;
grant execute on function public.count_as_recurring_payment(uuid, uuid, date) to authenticated;
