-- 0034: a next budget may be longer than 31 days (R122).
--
-- edit_targets (0005) refused to create a next budget over 31 days long. With paydays moved off
-- weekends and bank holidays (0029, 'before' for everyone), a budget can run longer: paid on the
-- 28th, Mon 28 Dec 2026 (Boxing Day's substitute) moves to Thu 24 Dec, and Thu 28 Jan 2027 doesn't,
-- so the budget from 24 Dec runs 35 days to 27 Jan; the last working day gives 33 (Fri 26 Feb to
-- Tue 30 Mar 2027). Editing the next budget (D8) failed on those. The limit becomes 42 days, the
-- bound src/lib/calc/periods.test.ts checks every schedule against; nothing else changes.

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
begin
  if uid is null then
    raise exception 'budget edit: not signed in' using errcode = '42501';
  end if;
  if p_scope is null or p_scope not in ('this', 'next') then
    raise exception 'budget edit: scope must be this or next' using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;

  select * into current from public.budget_periods where id = p_period_id and user_id = uid;
  if not found then
    raise exception 'budget edit: no such period' using errcode = 'P0002';
  end if;

  select id into next_id
  from public.budget_periods
  where user_id = uid and start_date = current.end_date + 1;

  if next_id is null and p_scope = 'next' then
    -- A period is at most 6 weeks long: a month and the few days a moved payday adds (R122).
    if p_next_end is null or p_next_end < current.end_date + 1 or p_next_end > current.end_date + 42 then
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
