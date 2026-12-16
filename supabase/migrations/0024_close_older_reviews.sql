-- 0024: older budgets that were never reviewed are closed as they were (R21, David 16 Dec).
--
-- Only the most recent ended budget waits for a review and counts in Left to spend. Every older
-- budget that was never reviewed is closed as it was: marked reviewed (reviewed_at) with
-- closed_unreviewed = true, no leftover_movements row and no carry, so its result never reaches
-- today's figures and record_leftover refuses it (PT409, already reviewed). This replaces Task 8's
-- pendingLeftover, which added every unreviewed ended budget, however old.
--
-- close_older_reviews(p_today) closes the caller's own: every unreviewed budget that ended before
-- the most recent one to have ended by p_today (never later than tomorrow on the server's clock, so
-- a far-off p_today can't close the budget still waiting). The app calls it when a new budget starts
-- (ensureCurrentPeriod); it returns how many it closed. Like the other review functions it is
-- security invoker with an empty search_path, signed-in users only, and locks the caller's profile
-- row first so it runs one at a time with record_leftover and renewals.
--
-- The late-change trigger (0012) leaves a closed budget alone: an expense added to it later
-- changes only its own figures, as before for a budget never reviewed, and moves nothing into a
-- later budget.
--
-- Existing data: every budget that is closed by this rule today is closed here.

alter table public.budget_periods add column closed_unreviewed boolean not null default false;

create function public.close_older_reviews(p_today date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_latest date;
  v_closed integer;
begin
  if uid is null then
    raise exception 'close_older_reviews: not signed in' using errcode = '42501';
  end if;
  if p_today is null then
    raise exception 'close_older_reviews: today''s date is needed' using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;

  select max(end_date) into v_latest
  from public.budget_periods
  where user_id = uid and end_date < least(p_today, current_date + 1);
  if v_latest is null then
    return 0;
  end if;

  update public.budget_periods
  set reviewed_at = now(), closed_unreviewed = true
  where user_id = uid and reviewed_at is null and end_date < v_latest;
  get diagnostics v_closed = row_count;
  return v_closed;
end;
$$;

revoke execute on function public.close_older_reviews(date) from public, anon;
grant execute on function public.close_older_reviews(date) to authenticated;

-- The late-change trigger function: as in 0012, but a closed budget's changes stay with it.
create or replace function private.carry_late_changes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_changes jsonb;
  v_users uuid[];
  r record;
  v_target uuid;
begin
  -- Supabase Auth deleting an account: the expenses go by cascade with
  -- everything else of the user's, so there is nothing to adjust.
  if current_user = 'supabase_auth_admin' then
    return null;
  end if;

  -- Each referenced transition table exists only for its operation; PL/pgSQL
  -- plans a statement when it first runs, so the other branches are never planned.
  if tg_op = 'INSERT' then
    select jsonb_agg(jsonb_build_object('user_id', n.user_id, 'date', n.date, 'delta', n.amount_pence))
    into v_changes from new_rows n where n.fund_id is null;
  elsif tg_op = 'DELETE' then
    select jsonb_agg(jsonb_build_object('user_id', o.user_id, 'date', o.date, 'delta', -o.amount_pence))
    into v_changes from old_rows o where o.fund_id is null;
  else
    select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'date', c.date, 'delta', c.delta))
    into v_changes
    from (
      select x.user_id, x.date, sum(x.delta) as delta
      from (select o.user_id, o.date, -o.amount_pence as delta from old_rows o where o.fund_id is null
            union all
            select n.user_id, n.date, n.amount_pence from new_rows n where n.fund_id is null) as x
      group by x.user_id, x.date
      having sum(x.delta) <> 0
    ) as c;
  end if;

  if v_changes is null then
    return null;
  end if;

  -- Serialise with record_leftover, so a review and a late change never miss each other.
  select array_agg(distinct c.user_id order by c.user_id) into v_users
  from jsonb_to_recordset(v_changes) as c (user_id uuid);
  perform 1 from public.profiles where user_id = any (v_users) order by user_id for update;

  for r in
    select c.user_id, p.id as source_id, p.end_date, sum(c.delta) as delta
    from jsonb_to_recordset(v_changes) as c (user_id uuid, date date, delta bigint)
    join public.budget_periods p
      on p.user_id = c.user_id and c.date between p.start_date and p.end_date
    where p.reviewed_at is not null and not p.closed_unreviewed
    group by c.user_id, p.id, p.end_date
    having sum(c.delta) <> 0
    order by c.user_id, p.end_date
  loop
    select id into v_target
    from public.budget_periods
    where user_id = r.user_id and start_date > r.end_date and reviewed_at is null
    order by start_date
    limit 1;
    if v_target is null then
      -- Every later period is reviewed too (only possible for rows written
      -- around the app): the latest one takes it, so the change isn't lost.
      select id into v_target
      from public.budget_periods
      where user_id = r.user_id and start_date > r.end_date
      order by start_date desc
      limit 1;
    end if;
    if v_target is null then
      -- No later period at all (the source is the user's latest period): its
      -- own figures already show the change; say so in the log.
      raise warning 'carry_late_changes: no period after % to adjust (user %, change %)', r.end_date, r.user_id, r.delta;
      continue;
    end if;

    update public.budget_periods
    set unassigned_carry_pence = unassigned_carry_pence - r.delta
    where id = v_target and user_id = r.user_id;
    insert into public.carry_adjustments (user_id, period_id, source_period_id, amount_pence, reason)
    values (r.user_id, v_target, r.source_id, -r.delta, 'late_change');
  end loop;
  return null;
end;
$$;

-- Close what is already older than the latest ended budget.
update public.budget_periods p
set reviewed_at = now(), closed_unreviewed = true
where p.reviewed_at is null
  and p.end_date < (
    select max(q.end_date) from public.budget_periods q
    where q.user_id = p.user_id and q.end_date < current_date
  );
