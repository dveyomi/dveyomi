-- 0022: the leftover standard (D9, D9d, D9c): split a leftover across the next budget and funds,
-- and Undo a review right after it is recorded.
--
-- leftover_movements had one row per period (unique (user_id, period_id)); a split writes one row per
-- part, so that key goes. record_leftover and record_leftover_split lock the caller's profile and the
-- period row and refuse a period already reviewed (PT409), so a period still gets one decision.
--
-- fund_movement_id links a leftover row to the fund movement it wrote, so Undo can remove exactly that
-- movement. record_leftover is the 0012 function, writing that link (nothing else changes).
--
-- record_leftover_split(p_period_id, p_today, p_amount_pence, p_parts):
--   p_parts is a JSON array of {"fund_id": uuid or null, "amount_pence": int}; a null fund_id is the
--   next budget (the current period's unassigned carry), at most once. Each part is at least 1p, the
--   funds are distinct and the caller's, and the parts add up to p_amount_pence, which must be the
--   period's leftover now (> 0). Refusals as record_leftover: 42501, 22023, P0002, PT425, PT409,
--   PT422, PT404.
--
-- undo_leftover(p_period_id, p_today): puts a reviewed period back to "not reviewed" and every pound
--   where it was before the review. A carry is taken back off the period it went into; a fund
--   contribution the review wrote is deleted. Refuses, changing nothing: 42501 not signed in; 22023 a
--   today more than a day from the server's; P0002 not the caller's period; PT409 not reviewed (nothing
--   to undo); PT423 an overspend review, a review recorded before 0022 (no link to its fund movement),
--   or a later change to the period's spending already carried (undoing would count it twice); PT402 a
--   fund no longer holds what the review put in.
--
-- Both are security invoker with an empty search_path, callable only by signed-in users.

alter table public.leftover_movements drop constraint leftover_movements_user_id_period_id_key;
create index leftover_movements_period_idx on public.leftover_movements (period_id, user_id);

alter table public.leftover_movements
  add column fund_movement_id uuid,
  add constraint leftover_movements_fund_movement_fkey foreign key (fund_movement_id, user_id)
    references public.fund_movements (id, user_id) on delete set null (fund_movement_id);
create index leftover_movements_fund_movement_idx on public.leftover_movements (fund_movement_id, user_id);

-- record_leftover --------------------------------------------------------------------

create or replace function public.record_leftover(
  p_period_id uuid,
  p_today date,
  p_amount_pence bigint,
  p_destination text default null,
  p_fund_id uuid default null,
  p_new_fund_name text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period public.budget_periods;
  v_current public.budget_periods;
  v_spent bigint;
  v_result bigint;
  v_over bigint := greatest(-p_amount_pence, 0);
  v_fund_id uuid;
  v_balance bigint;
  v_movement_id uuid;
begin
  if uid is null then
    raise exception 'record_leftover: not signed in' using errcode = '42501';
  end if;

  if p_period_id is null or p_today is null
     or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'record_leftover: a period and today''s date are needed' using errcode = '22023';
  end if;
  if p_amount_pence is null or p_amount_pence not between -100000000000 and 1000000000 then
    raise exception 'record_leftover: an amount of −£1bn to £10m is needed' using errcode = '22023';
  end if;
  if (p_amount_pence = 0) <> (p_destination is null)
     or (p_destination is not null and p_destination not in ('fund', 'next_period', 'unassigned'))
     or (p_amount_pence < 0 and p_destination not in ('fund', 'next_period')) then
    raise exception 'record_leftover: a leftover goes to a fund, next_period or unassigned; an overspend comes from next_period or a fund'
      using errcode = '22023';
  end if;
  if (p_destination is not distinct from 'fund') <> (p_fund_id is not null or p_new_fund_name is not null)
     or (p_fund_id is not null and p_new_fund_name is not null)
     or (p_new_fund_name is not null and (p_amount_pence < 0 or char_length(btrim(p_new_fund_name)) not between 1 and 50)) then
    raise exception 'record_leftover: a fund destination needs one fund, or for a leftover one new name (1-50)' using errcode = '22023';
  end if;

  -- Serialise with save_budget, renewals, savings confirms and late changes, then hold the period.
  perform 1 from public.profiles where user_id = uid for update;

  select * into v_period from public.budget_periods where id = p_period_id and user_id = uid for update;
  if not found then
    raise exception 'record_leftover: no such period' using errcode = 'P0002';
  end if;
  if v_period.end_date >= p_today then
    raise exception 'record_leftover: the period ending % has not ended', v_period.end_date using errcode = 'PT425';
  end if;
  if v_period.reviewed_at is not null then
    raise exception 'record_leftover: this period has already been reviewed' using errcode = 'PT409';
  end if;

  -- The check the caller's figure must pass: left to spend (summarise in
  -- src/lib/calc/budget.ts) = income − savings + carry − in-period spending
  -- not paid from a fund. Signed: below zero is an overspend.
  select coalesce(sum(t.amount_pence), 0) into v_spent
  from public.transactions t
  where t.user_id = uid and t.fund_id is null and t.date between v_period.start_date and v_period.end_date;
  v_result := v_period.income_pence - v_period.savings_pence + v_period.unassigned_carry_pence - v_spent;
  if p_amount_pence <> v_result then
    raise exception 'record_leftover: the result is now %', v_result using errcode = 'PT422';
  end if;

  if p_amount_pence > 0 and p_destination = 'fund' then
    if p_new_fund_name is not null then
      insert into public.funds (user_id, name) values (uid, btrim(p_new_fund_name)) returning id into v_fund_id;
    else
      select id into v_fund_id from public.funds where id = p_fund_id and user_id = uid;
      if not found then
        raise exception 'record_leftover: unknown fund' using errcode = 'PT404';
      end if;
    end if;
    insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
    values (uid, v_fund_id, p_today, 'contribution', p_amount_pence,
            'Left over from the budget ending ' || to_char(v_period.end_date, 'FMDD FMMonth YYYY'))
    returning id into v_movement_id;
    insert into public.leftover_movements (user_id, period_id, destination, fund_id, amount_pence, fund_movement_id)
    values (uid, v_period.id, 'fund', v_fund_id, p_amount_pence, v_movement_id);
  elsif p_amount_pence < 0 and p_destination = 'fund' then
    select id into v_fund_id from public.funds where id = p_fund_id and user_id = uid for update;
    if not found then
      raise exception 'record_leftover: unknown fund' using errcode = 'PT404';
    end if;
    v_balance := private.fund_balance(uid, v_fund_id);
    if v_over > v_balance then
      raise exception 'record_leftover: the fund holds %', greatest(v_balance, 0) using errcode = 'PT402';
    end if;
    insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
    values (uid, v_fund_id, p_today, 'withdrawal', v_over,
            'Covered ' || to_char(v_period.start_date, 'FMMonth') || ' overspend')
    returning id into v_movement_id;
    insert into public.leftover_movements (user_id, period_id, kind, destination, fund_id, amount_pence, fund_movement_id)
    values (uid, v_period.id, 'overspend', 'fund', v_fund_id, v_over, v_movement_id);
  elsif p_destination is not null then
    select * into v_current
    from public.budget_periods
    where user_id = uid and start_date <= p_today and end_date >= p_today
    for update;
    if not found then
      raise exception 'record_leftover: there is no current period to carry into' using errcode = 'P0002';
    end if;
    update public.budget_periods
    set unassigned_carry_pence = unassigned_carry_pence + p_amount_pence
    where id = v_current.id and user_id = uid;
    if p_amount_pence < 0 then
      insert into public.carry_adjustments (user_id, period_id, source_period_id, amount_pence, reason)
      values (uid, v_current.id, v_period.id, p_amount_pence, 'overspend');
      insert into public.leftover_movements (user_id, period_id, kind, destination, amount_pence, carried_to_period_id)
      values (uid, v_period.id, 'overspend', 'next_period', v_over, v_current.id);
    else
      insert into public.leftover_movements (user_id, period_id, destination, amount_pence, carried_to_period_id)
      values (uid, v_period.id, p_destination, p_amount_pence, v_current.id);
    end if;
  end if;

  update public.budget_periods set reviewed_at = now() where id = v_period.id and user_id = uid;
end;
$$;

-- record_leftover_split ----------------------------------------------------------------

create function public.record_leftover_split(
  p_period_id uuid,
  p_today date,
  p_amount_pence bigint,
  p_parts jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period public.budget_periods;
  v_current public.budget_periods;
  v_spent bigint;
  v_result bigint;
  v_part jsonb;
  v_fund_id uuid;
  v_amount bigint;
  v_sum bigint := 0;
  v_nexts int := 0;
  v_movement_id uuid;
begin
  if uid is null then
    raise exception 'record_leftover_split: not signed in' using errcode = '42501';
  end if;
  if p_period_id is null or p_today is null
     or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'record_leftover_split: a period and today''s date are needed' using errcode = '22023';
  end if;
  if p_amount_pence is null or p_amount_pence not between 1 and 1000000000 then
    raise exception 'record_leftover_split: a leftover of 1p to £10m is needed' using errcode = '22023';
  end if;
  if p_parts is null or jsonb_typeof(p_parts) <> 'array' or jsonb_array_length(p_parts) not between 1 and 20 then
    raise exception 'record_leftover_split: 1 to 20 parts are needed' using errcode = '22023';
  end if;
  for v_part in select value from jsonb_array_elements(p_parts) loop
    if jsonb_typeof(v_part) <> 'object'
       or jsonb_typeof(v_part -> 'amount_pence') is distinct from 'number'
       or (v_part ? 'fund_id' and jsonb_typeof(v_part -> 'fund_id') not in ('string', 'null')) then
      raise exception 'record_leftover_split: each part is {fund_id, amount_pence}' using errcode = '22023';
    end if;
    v_amount := (v_part ->> 'amount_pence')::numeric;
    if v_amount::numeric <> (v_part ->> 'amount_pence')::numeric or v_amount not between 1 and 1000000000 then
      raise exception 'record_leftover_split: each part is a whole 1p to £10m' using errcode = '22023';
    end if;
    v_sum := v_sum + v_amount;
    if v_part ->> 'fund_id' is null then
      v_nexts := v_nexts + 1;
    end if;
  end loop;
  if v_nexts > 1
     or (select count(distinct value ->> 'fund_id') from jsonb_array_elements(p_parts) where value ->> 'fund_id' is not null)
        <> jsonb_array_length(p_parts) - v_nexts then
    raise exception 'record_leftover_split: the next budget and each fund at most once' using errcode = '22023';
  end if;
  if v_sum <> p_amount_pence then
    raise exception 'record_leftover_split: the parts add up to %, not %', v_sum, p_amount_pence using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;

  select * into v_period from public.budget_periods where id = p_period_id and user_id = uid for update;
  if not found then
    raise exception 'record_leftover_split: no such period' using errcode = 'P0002';
  end if;
  if v_period.end_date >= p_today then
    raise exception 'record_leftover_split: the period ending % has not ended', v_period.end_date using errcode = 'PT425';
  end if;
  if v_period.reviewed_at is not null then
    raise exception 'record_leftover_split: this period has already been reviewed' using errcode = 'PT409';
  end if;

  -- The same check as record_leftover: the leftover now, worked out from the stored figures.
  select coalesce(sum(t.amount_pence), 0) into v_spent
  from public.transactions t
  where t.user_id = uid and t.fund_id is null and t.date between v_period.start_date and v_period.end_date;
  v_result := v_period.income_pence - v_period.savings_pence + v_period.unassigned_carry_pence - v_spent;
  if p_amount_pence <> v_result then
    raise exception 'record_leftover_split: the result is now %', v_result using errcode = 'PT422';
  end if;

  for v_part in select value from jsonb_array_elements(p_parts) loop
    v_amount := (v_part ->> 'amount_pence')::bigint;
    if v_part ->> 'fund_id' is null then
      select * into v_current
      from public.budget_periods
      where user_id = uid and start_date <= p_today and end_date >= p_today
      for update;
      if not found then
        raise exception 'record_leftover_split: there is no current period to carry into' using errcode = 'P0002';
      end if;
      update public.budget_periods
      set unassigned_carry_pence = unassigned_carry_pence + v_amount
      where id = v_current.id and user_id = uid;
      insert into public.leftover_movements (user_id, period_id, destination, amount_pence, carried_to_period_id)
      values (uid, v_period.id, 'next_period', v_amount, v_current.id);
    else
      begin
        v_fund_id := (v_part ->> 'fund_id')::uuid;
      exception when invalid_text_representation then
        raise exception 'record_leftover_split: a fund id is malformed' using errcode = '22023';
      end;
      perform 1 from public.funds where id = v_fund_id and user_id = uid;
      if not found then
        raise exception 'record_leftover_split: unknown fund' using errcode = 'PT404';
      end if;
      insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
      values (uid, v_fund_id, p_today, 'contribution', v_amount,
              'Left over from the budget ending ' || to_char(v_period.end_date, 'FMDD FMMonth YYYY'))
      returning id into v_movement_id;
      insert into public.leftover_movements (user_id, period_id, destination, fund_id, amount_pence, fund_movement_id)
      values (uid, v_period.id, 'fund', v_fund_id, v_amount, v_movement_id);
    end if;
  end loop;

  update public.budget_periods set reviewed_at = now() where id = v_period.id and user_id = uid;
end;
$$;

revoke execute on function public.record_leftover_split(uuid, date, bigint, jsonb) from public, anon;
grant execute on function public.record_leftover_split(uuid, date, bigint, jsonb) to authenticated;

-- undo_leftover ----------------------------------------------------------------------------

create function public.undo_leftover(p_period_id uuid, p_today date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period public.budget_periods;
  v_move public.leftover_movements;
begin
  if uid is null then
    raise exception 'undo_leftover: not signed in' using errcode = '42501';
  end if;
  if p_period_id is null or p_today is null
     or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'undo_leftover: a period and today''s date are needed' using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;

  select * into v_period from public.budget_periods where id = p_period_id and user_id = uid for update;
  if not found then
    raise exception 'undo_leftover: no such period' using errcode = 'P0002';
  end if;
  if v_period.reviewed_at is null then
    raise exception 'undo_leftover: this period has not been reviewed' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.leftover_movements
             where user_id = uid and period_id = v_period.id
               and (kind <> 'leftover' or (destination = 'fund' and fund_movement_id is null))) then
    raise exception 'undo_leftover: this review can''t be undone' using errcode = 'PT423';
  end if;
  if exists (select 1 from public.carry_adjustments
             where user_id = uid and source_period_id = v_period.id and reason = 'late_change') then
    raise exception 'undo_leftover: a later change to this budget was already carried' using errcode = 'PT423';
  end if;

  for v_move in
    select * from public.leftover_movements where user_id = uid and period_id = v_period.id for update
  loop
    if v_move.destination = 'fund' then
      perform 1 from public.funds where id = v_move.fund_id and user_id = uid for update;
      if private.fund_balance(uid, v_move.fund_id) < v_move.amount_pence then
        raise exception 'undo_leftover: the fund holds less than the review put in' using errcode = 'PT402';
      end if;
      delete from public.fund_movements where id = v_move.fund_movement_id and user_id = uid;
    elsif v_move.carried_to_period_id is not null then
      update public.budget_periods
      set unassigned_carry_pence = unassigned_carry_pence - v_move.amount_pence
      where id = v_move.carried_to_period_id and user_id = uid;
    end if;
  end loop;

  delete from public.leftover_movements where user_id = uid and period_id = v_period.id;
  update public.budget_periods set reviewed_at = null where id = v_period.id and user_id = uid;
end;
$$;

revoke execute on function public.undo_leftover(uuid, date) from public, anon;
grant execute on function public.undo_leftover(uuid, date) to authenticated;
