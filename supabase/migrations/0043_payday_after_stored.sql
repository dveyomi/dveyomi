-- 0043: the next budget after a later payday runs to the payday after (R122; Task 7, deferred from
-- Task 0b).
--
-- When a later payday is set after a budget was stored on a payday (a month paid on a later day,
-- 'after'), the days between its end and that payday have no pay of their own: the app
-- (src/lib/calc/periods.ts, budgetPeriodContaining) now joins them to the next budget, which runs to the day before the payday after. Paid on the 1st,
-- January paid on the 5th, December stored 1–31 Dec: the next budget is 1–31 Jan, not 1–4 Jan, a
-- sliver renewing would give a whole income. edit_targets (0034) refused that end, as a payday (5 Jan)
-- falls inside it; this allows that one payday, and only when this budget took a payday (it started
-- on one, or began after one with no payday inside it, as R120's first budget does) and the payday
-- after it comes after its end. Same signature, grants and errors. Nothing else changes.
--
-- Edited in place while local only (Task 7 fix round 1, R120's first budget): a database that ran an
-- earlier version needs `npx supabase db reset` (or this file run again by hand).

create or replace function private.edit_targets(p_period_id uuid, p_next_end date, p_scope text)
returns uuid[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  current public.budget_periods;
  next_id uuid;
  v_schedule text;
  v_start_day int;
  v_anchor date;
  v_rule text;
  v_region text;
  v_overrides jsonb;
  v_took date;
  v_after date;
begin
  if uid is null then
    raise exception 'budget edit: not signed in' using errcode = '42501';
  end if;
  if p_scope is null or p_scope not in ('this', 'next') then
    raise exception 'budget edit: scope must be this or next' using errcode = '22023';
  end if;

  select p.pay_schedule, p.budget_start_day, p.pay_anchor, p.nonworking_rule,
         case when p.currency = 'GBP' then p.holiday_region end,
         (select coalesce(jsonb_object_agg(o.month::text, o.day), '{}'::jsonb) from public.payday_overrides o where o.user_id = uid)
  into v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides
  from public.profiles p where p.user_id = uid for update;

  select * into current from public.budget_periods where id = p_period_id and user_id = uid;
  if not found then
    raise exception 'budget edit: no such period' using errcode = 'P0002';
  end if;

  select id into next_id
  from public.budget_periods
  where user_id = uid and start_date = current.end_date + 1;

  -- The payday this budget took: its start when that is a payday the pay settings give, or, for one
  -- that began between paydays with none inside it (R120's first budget, from today), the payday
  -- before its start (periods.ts, payTaken). When the payday after that comes after this budget's
  -- end, this budget's pay is spent: the days until that payday join the next budget, which then
  -- runs to the payday after (budgetPeriodContaining). A budget made under another day of the month,
  -- with a payday inside it, took none and keeps the old rule: the next one ends at the first payday.
  if private.is_payday(current.start_date, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides) then
    v_took := current.start_date;
  elsif not exists (
    select 1 from generate_series(current.start_date + 1, current.end_date, interval '1 day') d
    where private.is_payday(d::date, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides)
  ) then
    select d::date into v_took
    from generate_series(current.start_date - 1, current.start_date - 100, interval '-1 day') d
    where private.is_payday(d::date, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides)
    order by d desc
    limit 1;
  end if;
  if v_took is not null then
    select d::date into v_after
    from generate_series(v_took + 1, v_took + 100, interval '1 day') d
    where private.is_payday(d::date, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides)
    order by d
    limit 1;
  end if;
  if v_after is not null and v_after <= current.end_date + 1 then
    v_after := null;
  end if;

  if next_id is null and p_scope = 'next' then
    -- The next budget runs from the day after this one to the day before the next payday the pay
    -- settings give (budgetPeriodContaining), or to the day before a budget already stored.
    if p_next_end is null or p_next_end < current.end_date + 1 or p_next_end > current.end_date + 100
       or not (
         exists (select 1 from public.budget_periods b where b.user_id = uid and b.start_date = p_next_end + 1)
         or (private.is_payday(p_next_end + 1, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides)
             and not exists (
               select 1 from generate_series(current.end_date + 2, p_next_end, interval '1 day') d
               where d::date is distinct from v_after
                 and private.is_payday(d::date, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides))))
    then
      raise exception 'budget edit: % is not the end of the next period', p_next_end using errcode = '22023';
    end if;
    select r.id into next_id from public.renew_period(current.end_date + 1, p_next_end) as r;
  end if;

  if p_scope = 'next' then
    return array[next_id];
  end if;
  return array_remove(array[current.id, next_id], null);
end;
$$;

revoke execute on function private.edit_targets(uuid, date, text) from public, anon;
grant execute on function private.edit_targets(uuid, date, text) to authenticated;
