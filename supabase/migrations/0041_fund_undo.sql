-- Task 12: every move of money in or out of a fund can be undone from its toast (R131, R132).
--
-- fund_undos: one row per change Undo can take back, with the movements it wrote.
--   withdraw_from_fund (0011)   now returns the row's id ('withdrawal'): FA2's Undo.
--   move_between_funds (0011)   now returns the row's id ('transfer'): Move to another fund's Undo.
--   confirm_savings_split (0006) now returns the row's id ('savings'): F6's Undo.
-- Each keeps its arguments, checks, errors and writes; only the return type and the row are new, so the
-- three are dropped and created again (a return type can't change in place) with their grants.
--
-- undo_fund_change(id) deletes the movements and puts the budget back as it was:
--   'withdrawal' into this month's spending money: the carry goes down again, with a balancing 'to_fund'
--     line (carry_adjustments are append-only);
--   'transfer': the second fund must still hold what it got;
--   'savings': every fund must still hold its part; the prompt waits again, keeping the split as its prefill.
-- Refuses PT409 when undone already, a movement is gone, a fund holds less than it got, or (money that
-- went into spending) that budget has been reviewed or closed.
--
-- All security invoker with an empty search_path, callable only by signed-in users.

create table public.fund_undos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('withdrawal', 'transfer', 'savings')),
  movement_ids uuid[] not null check (cardinality(movement_ids) between 1 and 20),
  -- The budget the money went into ('withdrawal') or whose savings were moved ('savings').
  period_id uuid,
  amount_pence bigint not null check (amount_pence between 1 and 1000000000),
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  foreign key (period_id, user_id) references public.budget_periods (id, user_id) on delete cascade
);
create index fund_undos_user_idx on public.fund_undos (user_id);
create index fund_undos_period_idx on public.fund_undos (period_id, user_id);

alter table public.fund_undos enable row level security;
revoke all on public.fund_undos from anon, authenticated;
grant select, insert, update on public.fund_undos to authenticated;
create policy "fund_undos: owner select" on public.fund_undos for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "fund_undos: owner insert" on public.fund_undos for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "fund_undos: owner update" on public.fund_undos for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- withdraw_from_fund ---------------------------------------------------------------

drop function public.withdraw_from_fund(uuid, date, bigint, text, uuid);

create function public.withdraw_from_fund(
  p_fund_id uuid,
  p_date date,
  p_amount_pence bigint,
  p_note text default null,
  p_to_period_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_balance bigint;
  v_period public.budget_periods;
  v_prefix text;
  v_movement uuid;
  v_id uuid;
begin
  if uid is null then
    raise exception 'withdraw_from_fund: not signed in' using errcode = '42501';
  end if;
  if p_date is null or p_amount_pence is null or p_amount_pence not between 1 and 1000000000
     or char_length(p_note) > 200 then
    raise exception 'withdraw_from_fund: a date, an amount of 1p to £10m and a note of up to 200 are needed'
      using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;
  perform 1 from public.funds where id = p_fund_id and user_id = uid for update;
  if not found then
    raise exception 'withdraw_from_fund: unknown fund' using errcode = 'PT404';
  end if;

  if p_to_period_id is not null then
    select * into v_period from public.budget_periods where id = p_to_period_id and user_id = uid for update;
    if not found then
      raise exception 'withdraw_from_fund: unknown period' using errcode = 'PT404';
    end if;
    v_prefix := 'Moved to ' || to_char(v_period.start_date, 'FMMonth') || ' spending';
  end if;

  v_balance := private.fund_balance(uid, p_fund_id);
  if p_amount_pence > v_balance then
    raise exception 'withdraw_from_fund: the fund holds %', greatest(v_balance, 0) using errcode = 'PT422';
  end if;

  insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
  values (uid, p_fund_id, p_date, 'withdrawal', p_amount_pence, private.movement_note(v_prefix, p_note))
  returning id into v_movement;

  if p_to_period_id is not null then
    update public.budget_periods
    set unassigned_carry_pence = unassigned_carry_pence + p_amount_pence
    where id = v_period.id and user_id = uid;
    insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
    values (uid, v_period.id, p_fund_id, p_amount_pence, 'from_fund');
  end if;

  insert into public.fund_undos (user_id, kind, movement_ids, period_id, amount_pence)
  values (uid, 'withdrawal', array[v_movement], p_to_period_id, p_amount_pence)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.withdraw_from_fund(uuid, date, bigint, text, uuid) from public, anon;
grant execute on function public.withdraw_from_fund(uuid, date, bigint, text, uuid) to authenticated;

-- move_between_funds ---------------------------------------------------------------

drop function public.move_between_funds(uuid, uuid, date, bigint, text);

create function public.move_between_funds(
  p_from_id uuid,
  p_to_id uuid,
  p_date date,
  p_amount_pence bigint,
  p_note text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_from text;
  v_to text;
  v_balance bigint;
  v_out uuid;
  v_in uuid;
  v_id uuid;
begin
  if uid is null then
    raise exception 'move_between_funds: not signed in' using errcode = '42501';
  end if;
  if p_from_id is null or p_to_id is null or p_date is null
     or p_amount_pence is null or p_amount_pence not between 1 and 1000000000
     or char_length(p_note) > 200 then
    raise exception 'move_between_funds: two funds, a date, an amount of 1p to £10m and a note of up to 200 are needed'
      using errcode = '22023';
  end if;
  if p_from_id = p_to_id then
    raise exception 'move_between_funds: choose a different fund to move to' using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;
  -- Both funds, locked in id order.
  perform 1 from public.funds where user_id = uid and id in (p_from_id, p_to_id) order by id for update;
  select name into v_from from public.funds where user_id = uid and id = p_from_id;
  select name into v_to from public.funds where user_id = uid and id = p_to_id;
  if v_from is null or v_to is null then
    raise exception 'move_between_funds: unknown fund' using errcode = 'PT404';
  end if;

  v_balance := private.fund_balance(uid, p_from_id);
  if p_amount_pence > v_balance then
    raise exception 'move_between_funds: the fund holds %', greatest(v_balance, 0) using errcode = 'PT422';
  end if;

  insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
  values (uid, p_from_id, p_date, 'withdrawal', p_amount_pence, private.movement_note('To ' || v_to, p_note))
  returning id into v_out;
  insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
  values (uid, p_to_id, p_date, 'contribution', p_amount_pence, private.movement_note('From ' || v_from, p_note))
  returning id into v_in;

  insert into public.fund_undos (user_id, kind, movement_ids, amount_pence)
  values (uid, 'transfer', array[v_out, v_in], p_amount_pence)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.move_between_funds(uuid, uuid, date, bigint, text) from public, anon;
grant execute on function public.move_between_funds(uuid, uuid, date, bigint, text) to authenticated;

-- confirm_savings_split ------------------------------------------------------------

drop function public.confirm_savings_split(uuid, date, jsonb);

create function public.confirm_savings_split(p_period_id uuid, p_date date, p_split jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_prompt public.savings_prompts;
  v_period public.budget_periods;
  v_line record;
  v_fund_id uuid;
  v_fund_ids uuid[] := '{}';
  v_amounts bigint[] := '{}';
  v_movements uuid[];
  v_id uuid;
begin
  if uid is null then
    raise exception 'confirm_savings_split: not signed in' using errcode = '42501';
  end if;

  if p_date is null or coalesce(jsonb_typeof(p_split), '') <> 'array' then
    raise exception 'confirm_savings_split: a date and 1 to 20 split lines are needed' using errcode = '22023';
  end if;
  if jsonb_array_length(p_split) not between 1 and 20
     or exists (select 1 from jsonb_array_elements(p_split) as e (value) where jsonb_typeof(e.value) <> 'object') then
    raise exception 'confirm_savings_split: a date and 1 to 20 split lines are needed' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_split) as e (value)
    where not private.is_whole_pence(e.value -> 'amount_pence', 0)
       or ((e.value ? 'fund_id') = (e.value ? 'new_name'))
       or (e.value ? 'fund_id' and jsonb_typeof(e.value -> 'fund_id') <> 'string')
       or (e.value ? 'new_name' and (
             jsonb_typeof(e.value -> 'new_name') <> 'string'
             or char_length(btrim(e.value ->> 'new_name')) not between 1 and 50))
       or (jsonb_typeof(e.value -> 'new_target_pence') <> 'null'
           and not private.is_whole_pence(e.value -> 'new_target_pence', 1))
  ) then
    raise exception 'confirm_savings_split: each line is a fund or a new fund with an amount of £0 to £10m'
      using errcode = '22023';
  end if;

  if (select count(*) <> count(distinct e.value ->> 'fund_id')
      from jsonb_array_elements(p_split) as e (value) where e.value ? 'fund_id')
     or (select count(*) <> count(distinct lower(btrim(e.value ->> 'new_name')))
         from jsonb_array_elements(p_split) as e (value) where e.value ? 'new_name') then
    raise exception 'confirm_savings_split: a fund appears twice' using errcode = '22023';
  end if;

  -- Serialise with save_budget and renewals, then hold the prompt.
  perform 1 from public.profiles where user_id = uid for update;

  select * into v_prompt
  from public.savings_prompts
  where user_id = uid and period_id = p_period_id
  for update;
  if not found then
    raise exception 'confirm_savings_split: no savings to move for this period' using errcode = 'P0002';
  end if;
  if v_prompt.status <> 'waiting' then
    raise exception 'confirm_savings_split: these savings have already been moved' using errcode = 'PT409';
  end if;

  select * into v_period from public.budget_periods where user_id = uid and id = p_period_id;
  if v_period.start_date > p_date then
    raise exception 'confirm_savings_split: the period has not started yet' using errcode = '22023';
  end if;

  if (select sum((e.value ->> 'amount_pence')::bigint) from jsonb_array_elements(p_split) as e (value))
     <> v_period.savings_pence then
    raise exception 'confirm_savings_split: the split must add up to the savings (%)', v_period.savings_pence
      using errcode = 'PT422';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_split) as e (value)
    where e.value ? 'fund_id'
      and not exists (select 1 from public.funds f
                      where f.user_id = uid and f.id::text = e.value ->> 'fund_id')
  ) then
    raise exception 'confirm_savings_split: unknown fund' using errcode = 'PT404';
  end if;

  for v_line in
    select e.value, e.ord from jsonb_array_elements(p_split) with ordinality as e (value, ord) order by e.ord
  loop
    if v_line.value ? 'fund_id' then
      v_fund_id := (v_line.value ->> 'fund_id')::uuid;
    else
      insert into public.funds (user_id, name, target_pence)
      values (uid, btrim(v_line.value ->> 'new_name'), (v_line.value ->> 'new_target_pence')::bigint)
      returning id into v_fund_id;
    end if;
    if (v_line.value ->> 'amount_pence')::bigint > 0 then
      v_fund_ids := v_fund_ids || v_fund_id;
      v_amounts := v_amounts || (v_line.value ->> 'amount_pence')::bigint;
    end if;
  end loop;

  with written as (
    insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence)
    select uid, m.fund_id, p_date, 'contribution', m.amount
    from unnest(v_fund_ids, v_amounts) as m (fund_id, amount)
    returning id
  )
  select array_agg(id) into v_movements from written;

  update public.savings_prompts
  set status = 'confirmed',
      split = coalesce((select jsonb_object_agg(m.fund_id, m.amount)
                        from unnest(v_fund_ids, v_amounts) as m (fund_id, amount)), '{}'::jsonb)
  where user_id = uid and period_id = p_period_id;

  -- Nothing to undo when the savings were £0.
  if v_movements is null then
    return null;
  end if;
  insert into public.fund_undos (user_id, kind, movement_ids, period_id, amount_pence)
  values (uid, 'savings', v_movements, p_period_id, v_period.savings_pence)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.confirm_savings_split(uuid, date, jsonb) from public, anon;
grant execute on function public.confirm_savings_split(uuid, date, jsonb) to authenticated;

-- undo_fund_change -----------------------------------------------------------------

create function public.undo_fund_change(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_undo public.fund_undos;
  v_move record;
  v_found int;
begin
  if uid is null then
    raise exception 'undo_fund_change: not signed in' using errcode = '42501';
  end if;
  perform 1 from public.profiles where user_id = uid for update;
  select * into v_undo from public.fund_undos where id = p_id and user_id = uid for update;
  if not found or v_undo.undone_at is not null then
    raise exception 'undo_fund_change: nothing to undo' using errcode = 'PT409';
  end if;

  -- Every movement it wrote is still there, and each fund it put money in still holds it.
  perform 1 from public.funds f
  where f.user_id = uid and f.id in (select m.fund_id from public.fund_movements m where m.user_id = uid and m.id = any (v_undo.movement_ids))
  order by f.id for update;
  select count(*) into v_found from public.fund_movements where user_id = uid and id = any (v_undo.movement_ids);
  if v_found <> cardinality(v_undo.movement_ids) then
    raise exception 'undo_fund_change: the money has moved on' using errcode = 'PT409';
  end if;
  for v_move in
    select m.fund_id, sum(m.amount_pence) as amount
    from public.fund_movements m
    where m.user_id = uid and m.id = any (v_undo.movement_ids) and m.kind = 'contribution'
    group by m.fund_id
  loop
    if private.fund_balance(uid, v_move.fund_id) < v_move.amount then
      raise exception 'undo_fund_change: a fund no longer holds it' using errcode = 'PT409';
    end if;
  end loop;

  if v_undo.kind = 'savings' then
    perform 1 from public.savings_prompts where user_id = uid and period_id = v_undo.period_id and status = 'confirmed' for update;
    if not found then
      raise exception 'undo_fund_change: these savings are no longer moved' using errcode = 'PT409';
    end if;
  end if;

  if v_undo.kind = 'withdrawal' and v_undo.period_id is not null then
    -- A reviewed or closed budget has settled its result (record_leftover, close_cash) with this money in
    -- it; taking it back out now would count it twice (0035's undo_move_money_to_category refuses the same).
    perform 1 from public.budget_periods
    where id = v_undo.period_id and user_id = uid and reviewed_at is null and not closed_unreviewed
    for update;
    if not found then
      raise exception 'undo_fund_change: this budget has ended' using errcode = 'PT409';
    end if;
    update public.budget_periods set unassigned_carry_pence = unassigned_carry_pence - v_undo.amount_pence
    where id = v_undo.period_id and user_id = uid;
    insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
    select uid, v_undo.period_id, m.fund_id, -v_undo.amount_pence, 'to_fund'
    from public.fund_movements m where m.user_id = uid and m.id = v_undo.movement_ids[1];
  end if;

  delete from public.fund_movements where user_id = uid and id = any (v_undo.movement_ids);

  if v_undo.kind = 'savings' then
    update public.savings_prompts set status = 'waiting' where user_id = uid and period_id = v_undo.period_id;
  end if;
  update public.fund_undos set undone_at = now() where id = v_undo.id;
end;
$$;

revoke execute on function public.undo_fund_change(uuid) from public, anon;
grant execute on function public.undo_fund_change(uuid) to authenticated;
