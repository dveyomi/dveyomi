-- Recurring payments, Task 9 (E6y, E7): undo "Yes, add it", save a payment's screen, delete one.
--
-- Every function is security invoker (RLS applies to every statement), with an empty search_path,
-- callable only by signed-in users, and touches only the caller's rows. None is called by a trigger.
-- Errors: 42501 not signed in; 22023 malformed input or a today more than a day from the database's;
-- P0002 the payment is not the caller's (or is gone); PT409 it changed in a way undo can't take back;
-- 23503 a category, fund or debt that is not the caller's.
--
-- "No" (E6n) needs no function: its undo deletes the caller's own recurring_dismissals row (RLS).

-- made_from_suggestion ---------------------------------------------------------
-- Set by "Yes, add it" (E6y) on the rule it makes, so its Undo can take back only that.
alter table public.recurring_rules add column made_from_suggestion boolean not null default false;

-- create_recurring_rule, again (as 0007), with p_made_from_suggestion: "Yes, add it" marks its rule
-- in the same statement that makes it, so a failure can't leave a payment whose Undo refuses.
drop function public.create_recurring_rule(text, uuid, text, date, bigint, uuid, uuid[]);
create function public.create_recurring_rule(
  p_name text,
  p_category_id uuid,
  p_frequency text,
  p_anchor_date date,
  p_amount_pence bigint,
  p_fund_id uuid default null,
  p_link_ids uuid[] default '{}',
  p_made_from_suggestion boolean default false
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_links uuid[] := coalesce(p_link_ids, '{}');
  v_rule_id uuid;
  v_linked int;
begin
  if uid is null then
    raise exception 'create_recurring_rule: not signed in' using errcode = '42501';
  end if;
  if coalesce(char_length(btrim(p_name)), 0) not between 1 and 50
     or p_category_id is null or p_anchor_date is null
     or p_frequency is null or p_frequency not in ('weekly', 'fortnightly', 'monthly', 'quarterly', 'annually')
     or p_amount_pence is null or p_amount_pence not between 1 and 1000000000
     or cardinality(v_links) > 10
     or cardinality(v_links) <> (select count(distinct l) from unnest(v_links) as l) then
    raise exception 'create_recurring_rule: a name, category, frequency, anchor and amount are needed' using errcode = '22023';
  end if;

  insert into public.recurring_rules (user_id, name, category_id, fund_id, frequency, anchor_date, made_from_suggestion)
  values (uid, btrim(p_name), p_category_id, p_fund_id, p_frequency, p_anchor_date, coalesce(p_made_from_suggestion, false))
  returning id into v_rule_id;
  insert into public.recurring_prices (user_id, rule_id, effective_from, amount_pence)
  values (uid, v_rule_id, p_anchor_date, p_amount_pence);

  if cardinality(v_links) > 0 then
    if exists (select 1 from public.transactions
               where user_id = uid and id = any (v_links) and date > p_anchor_date) then
      raise exception 'create_recurring_rule: the anchor must be the latest linked payment' using errcode = '22023';
    end if;
    update public.transactions
    set recurring_rule_id = v_rule_id, unchecked = false
    where user_id = uid and id = any (v_links) and recurring_rule_id is null;
    get diagnostics v_linked = row_count;
    if v_linked <> cardinality(v_links) then
      raise exception 'create_recurring_rule: a payment is gone or already recurring' using errcode = 'PT409';
    end if;
    update public.recurring_rules set generated_through = p_anchor_date where id = v_rule_id;
  end if;
  return v_rule_id;
end;
$$;

revoke execute on function public.create_recurring_rule(text, uuid, text, date, bigint, uuid, uuid[], boolean) from public, anon;
grant execute on function public.create_recurring_rule(text, uuid, text, date, bigint, uuid, uuid[], boolean) to authenticated;

-- undo_make_recurring ---------------------------------------------------------
-- Undo for "Yes, add it": the expenses it linked become plain expenses again (they were the
-- caller's manual, checked expenses; create_recurring_rule only set their rule), any payment the
-- app added from the rule since is removed while still unchecked, and the rule and its prices go.
-- So every row is back as it was, and detection suggests the name again. A payment the app added
-- that the user has since checked or edited is a real expense now: PT409, nothing changes.
create function public.undo_make_recurring(p_rule_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'undo_make_recurring: not signed in' using errcode = '42501';
  end if;
  perform 1 from public.recurring_rules where id = p_rule_id and user_id = uid for update;
  if not found then
    raise exception 'undo_make_recurring: no such recurring payment' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.recurring_rules where id = p_rule_id and user_id = uid and made_from_suggestion) then
    raise exception 'undo_make_recurring: only a payment made from a suggestion can be undone' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.transactions
             where user_id = uid and recurring_rule_id = p_rule_id and source <> 'manual' and not unchecked) then
    raise exception 'undo_make_recurring: a payment it added has been checked' using errcode = 'PT409';
  end if;

  delete from public.transactions
  where user_id = uid and recurring_rule_id = p_rule_id and source <> 'manual';
  update public.transactions set recurring_rule_id = null
  where user_id = uid and recurring_rule_id = p_rule_id;
  delete from public.recurring_rules where id = p_rule_id and user_id = uid;
end;
$$;

revoke execute on function public.undo_make_recurring(uuid) from public, anon;
grant execute on function public.undo_make_recurring(uuid) to authenticated;

-- save_recurring_rule ---------------------------------------------------------
-- Save on a payment's screen (E7): its name, category, Paid from (p_fund_id, null = spending
-- money), debt, how often, next payment and amount, all at once. Changes apply from the next
-- payment on; payments already added keep theirs.
--   p_reschedule false: the schedule stays (p_next_date is its next payment). A new amount is a
--     price from that payment (never on or before the last one added), so nothing added moves.
--   p_reschedule true (the app sends it when how often or the next payment changed): the schedule
--     starts again from p_next_date (its new anchor, at p_amount_pence; later prices and skips go), with nothing
--     generated yet. p_next_date must come after the last payment added (one that exists) and not
--     after its end date.
-- p_next_date is today or later in either case.
create function public.save_recurring_rule(
  p_rule_id uuid,
  p_today date,
  p_name text,
  p_category_id uuid,
  p_frequency text,
  p_next_date date,
  p_amount_pence bigint,
  p_reschedule boolean,
  p_fund_id uuid default null,
  p_debt_id uuid default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_rule public.recurring_rules%rowtype;
  v_from date;
  v_current bigint;
begin
  if uid is null then
    raise exception 'save_recurring_rule: not signed in' using errcode = '42501';
  end if;
  if p_today is null or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'save_recurring_rule: today must be within a day of the server''s date' using errcode = '22023';
  end if;
  if coalesce(char_length(btrim(p_name)), 0) not between 1 and 50
     or p_category_id is null or p_reschedule is null
     or p_frequency is null or p_frequency not in ('weekly', 'fortnightly', 'monthly', 'quarterly', 'annually')
     or p_amount_pence is null or p_amount_pence not between 1 and 1000000000
     or p_next_date is null or p_next_date < p_today then
    raise exception 'save_recurring_rule: a name, category, frequency, amount and a next payment from today are needed'
      using errcode = '22023';
  end if;

  select * into v_rule from public.recurring_rules where id = p_rule_id and user_id = uid for update;
  if not found then
    raise exception 'save_recurring_rule: no such recurring payment' using errcode = 'P0002';
  end if;

  if p_reschedule then
    -- "After the last one added" means a payment that exists, not generated_through: catching up
    -- moves that to today even when nothing was due, and today must stay a choice then.
    if exists (select 1 from public.transactions
               where user_id = uid and recurring_rule_id = p_rule_id and date >= p_next_date)
       or (v_rule.end_date is not null and p_next_date > v_rule.end_date) then
      raise exception 'save_recurring_rule: the next payment must come after the last one added and by its end date'
        using errcode = '22023';
    end if;
    update public.recurring_rules
    set name = btrim(p_name), category_id = p_category_id, fund_id = p_fund_id, debt_id = p_debt_id,
        frequency = p_frequency, anchor_date = p_next_date, generated_through = null,
        -- Skips on the old schedule from the new start on would catch the new one by chance.
        skipped_dates = array(select d from unnest(v_rule.skipped_dates) as d where d < p_next_date order by d)
    where id = p_rule_id and user_id = uid;
    -- The new amount holds from the new start on: later prices belonged to the old schedule.
    delete from public.recurring_prices where user_id = uid and rule_id = p_rule_id and effective_from > p_next_date;
    insert into public.recurring_prices (user_id, rule_id, effective_from, amount_pence)
    values (uid, p_rule_id, p_next_date, p_amount_pence)
    on conflict (user_id, rule_id, effective_from) do update set amount_pence = excluded.amount_pence;
    return;
  end if;

  update public.recurring_rules
  set name = btrim(p_name), category_id = p_category_id, fund_id = p_fund_id, debt_id = p_debt_id
  where id = p_rule_id and user_id = uid;

  v_from := greatest(p_next_date, coalesce(v_rule.generated_through + 1, p_next_date));
  select amount_pence into v_current from public.recurring_prices
  where user_id = uid and rule_id = p_rule_id and effective_from <= v_from
  order by effective_from desc limit 1;
  if v_current is distinct from p_amount_pence then
    -- "From the next payment on": a later price would take the new amount back.
    delete from public.recurring_prices where user_id = uid and rule_id = p_rule_id and effective_from > v_from;
    insert into public.recurring_prices (user_id, rule_id, effective_from, amount_pence)
    values (uid, p_rule_id, v_from, p_amount_pence)
    on conflict (user_id, rule_id, effective_from) do update set amount_pence = excluded.amount_pence;
  end if;
end;
$$;

revoke execute on function public.save_recurring_rule(uuid, date, text, uuid, text, date, bigint, boolean, uuid, uuid)
  from public, anon;
grant execute on function public.save_recurring_rule(uuid, date, text, uuid, text, date, bigint, boolean, uuid, uuid)
  to authenticated;

-- delete_recurring_rule -------------------------------------------------------
-- Delete on a payment's screen (E7). One that never added a payment goes entirely. One with
-- payments ends instead, on the later of yesterday and the last payment added (never before its
-- anchor), and any pause is cleared: the payments already added stay as expenses, none are added
-- after today, and it leaves the Upcoming and All lists.
create function public.delete_recurring_rule(p_rule_id uuid, p_today date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_rule public.recurring_rules%rowtype;
begin
  if uid is null then
    raise exception 'delete_recurring_rule: not signed in' using errcode = '42501';
  end if;
  if p_today is null or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'delete_recurring_rule: today must be within a day of the server''s date' using errcode = '22023';
  end if;
  select * into v_rule from public.recurring_rules where id = p_rule_id and user_id = uid for update;
  if not found then
    raise exception 'delete_recurring_rule: no such recurring payment' using errcode = 'P0002';
  end if;

  if not exists (select 1 from public.transactions where user_id = uid and recurring_rule_id = p_rule_id) then
    delete from public.recurring_rules where id = p_rule_id and user_id = uid;
    return;
  end if;
  update public.recurring_rules
  set end_date = greatest(v_rule.anchor_date, coalesce(v_rule.generated_through, v_rule.anchor_date), p_today - 1),
      paused_until = null
  where id = p_rule_id and user_id = uid;
end;
$$;

revoke execute on function public.delete_recurring_rule(uuid, date) from public, anon;
grant execute on function public.delete_recurring_rule(uuid, date) to authenticated;
