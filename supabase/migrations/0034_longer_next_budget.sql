-- 0034: the next budget ends where the pay settings say, however long that is (R122).
--
-- edit_targets (0005) refused to create a next budget over 31 days long. With paydays moved off
-- weekends and bank holidays (0029, 'before' for everyone) and months paid on another day, a budget
-- can run longer: paid on the 28th, Mon 28 Dec 2026 (Boxing Day's substitute) moves to Thu 24 Dec,
-- so the budget from 24 Dec runs 35 days to 27 Jan; paid on the 1st with January on the 15th, the
-- one from 1 Dec runs 45 days to 14 Jan. Editing the next budget (D8) failed on those.
-- Instead of a cap, the end is checked against the profile's pay settings (private.is_payday, 0033):
-- it must be the day before the first payday after the next budget's start, or the day before a
-- budget already stored. 100 days bounds the search. Nothing else changes.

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

  if next_id is null and p_scope = 'next' then
    -- The next budget runs from the day after this one to the day before the next payday the pay
    -- settings give (budgetPeriodContaining), or to the day before a budget already stored.
    if p_next_end is null or p_next_end < current.end_date + 1 or p_next_end > current.end_date + 100
       or not (
         exists (select 1 from public.budget_periods b where b.user_id = uid and b.start_date = p_next_end + 1)
         or (private.is_payday(p_next_end + 1, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides)
             and not exists (
               select 1 from generate_series(current.end_date + 2, p_next_end, interval '1 day') d
               where private.is_payday(d::date, v_schedule, v_start_day, v_anchor, v_rule, v_region, v_overrides))))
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
