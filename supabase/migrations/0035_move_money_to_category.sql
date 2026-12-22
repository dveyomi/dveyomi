-- 0035: Move money into one category (D13o, from the category ⋯ menu, D2o), its Undo (D1m), and
-- "Starts short" shown once (R113, ST1d).
--
-- category_moves: one row per move, holding what Undo puts back; undone_at once it has been undone.
--
-- move_money_to_category(period, today, category, parts) moves money left in other categories of
-- this budget, or money in savings funds, into one category, in one transaction. A category part
-- lowers that category's amount; a fund part is withdrawn into this budget (a fund_movements
-- withdrawal and a 'from_fund' carry adjustment, as cover_overspend does); the total raises the one
-- category's amount. Unlike cover_overspend it fills any category in this budget, over or not
-- (the ⋯ menu is the same for every category, D2). It returns the move's id.
--
-- undo_move_money_to_category(move) puts every part back exactly: the category goes down by the
-- total, each category part goes back up, and each fund part's withdrawal is deleted and the money
-- leaves this budget again. carry_adjustments stay append-only (no one may change or delete them),
-- so that is a 'to_fund' adjustment of the same amount, recorded in the move's undo_adjustments; D8
-- leaves out both adjustments of an undone move. It refuses (PT409, changing nothing) when the move
-- can't be undone exactly: already undone, its budget reviewed or closed, the category no longer holds
-- the money, or a row it made is gone.
--
-- budget_periods.short_seen_at: when the budget that starts short (an overspend carried from the
-- last one) was first opened, so the roll plays once per budget per account (R113).
--
-- Error codes, as cover_overspend: 22023 bad input; P0002 no such current period; PT423 a category
-- has less left (or isn't in this budget); PT402 a fund holds less; PT404 unknown savings fund;
-- PT409 Undo can't put it back.

alter table public.budget_periods add column short_seen_at timestamptz;

create table public.category_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period_id uuid not null,
  category_id uuid not null,
  -- [{"category_id", "amount_pence"} | {"fund_id", "amount_pence", "movement_id", "adjustment_id"}]
  parts jsonb not null check (jsonb_typeof(parts) = 'array'),
  -- The 'to_fund' carry adjustments Undo wrote, one per fund part (ids).
  undo_adjustments jsonb not null default '[]' check (jsonb_typeof(undo_adjustments) = 'array'),
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  foreign key (period_id, user_id) references public.budget_periods (id, user_id) on delete cascade
);
create index category_moves_user_idx on public.category_moves (user_id);
create index category_moves_period_idx on public.category_moves (period_id, user_id);

alter table public.category_moves enable row level security;
revoke all on public.category_moves from anon, authenticated;
grant select, insert, update, delete on public.category_moves to authenticated;
create policy "category_moves: owner select" on public.category_moves for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "category_moves: owner insert" on public.category_moves for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "category_moves: owner update" on public.category_moves for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "category_moves: owner delete" on public.category_moves for delete to authenticated
  using ((select auth.uid()) = user_id);

create function public.move_money_to_category(p_period_id uuid, p_today date, p_category_id uuid, p_parts jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_id uuid;
  v_period public.budget_periods;
  v_part record;
  v_left bigint;
  v_balance bigint;
  v_total bigint := 0;
  v_movement uuid;
  v_adjustment uuid;
  v_parts jsonb := '[]'::jsonb;
begin
  if uid is null then
    raise exception 'move_money_to_category: not signed in' using errcode = '42501';
  end if;
  if p_period_id is null or p_category_id is null or p_today is null or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'move_money_to_category: a period, a category and today''s date are needed' using errcode = '22023';
  end if;
  if coalesce(jsonb_typeof(p_parts), '') <> 'array' or jsonb_array_length(p_parts) not between 1 and 40 then
    raise exception 'move_money_to_category: 1 to 40 parts are needed' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_parts) as e (v)
    where jsonb_typeof(e.v) <> 'object'
       or ((e.v ? 'category_id') = (e.v ? 'fund_id'))
       or jsonb_typeof(e.v -> 'amount_pence') <> 'number'
       or (e.v ->> 'amount_pence') !~ '^[0-9]{1,10}$'
       or (e.v ->> 'amount_pence')::bigint not between 1 and 1000000000
       or ((e.v ? 'category_id') and (e.v ->> 'category_id') !~* '^[0-9a-f-]{36}$')
       or ((e.v ? 'fund_id') and (e.v ->> 'fund_id') !~* '^[0-9a-f-]{36}$')
       or ((e.v ? 'category_id') and (e.v ->> 'category_id')::uuid = p_category_id)
  ) then
    raise exception 'move_money_to_category: each part is one other category or one fund, with 1p to £10m' using errcode = '22023';
  end if;
  if (select count(*) <> count(distinct coalesce(e.v ->> 'category_id', e.v ->> 'fund_id'))
      from jsonb_array_elements(p_parts) as e (v)) then
    raise exception 'move_money_to_category: a source appears twice' using errcode = '22023';
  end if;

  -- Serialise with save_budget, renewals, covers and fund moves, then hold the period.
  perform 1 from public.profiles where user_id = uid for update;
  select * into v_period from public.budget_periods where id = p_period_id and user_id = uid for update;
  if not found or p_today not between v_period.start_date and v_period.end_date then
    raise exception 'move_money_to_category: no such current period' using errcode = 'P0002';
  end if;
  perform 1 from public.allocations where user_id = uid and period_id = v_period.id and category_id = p_category_id for update;
  if not found then
    raise exception 'move_money_to_category: the category isn''t in this budget' using errcode = 'P0002';
  end if;

  for v_part in
    select (e.v ->> 'category_id')::uuid as category_id, (e.v ->> 'fund_id')::uuid as fund_id,
           (e.v ->> 'amount_pence')::bigint as amount
    from jsonb_array_elements(p_parts) as e (v)
  loop
    v_total := v_total + v_part.amount;
    if v_part.category_id is not null then
      select a.amount_pence - coalesce((
        select sum(t.amount_pence) from public.transactions t
        where t.user_id = uid and t.category_id = a.category_id and t.fund_id is null
          and t.date between v_period.start_date and v_period.end_date), 0)
      into v_left
      from public.allocations a
      where a.user_id = uid and a.period_id = v_period.id and a.category_id = v_part.category_id
      for update;
      if not found then
        raise exception 'move_money_to_category: the category has 0 left' using errcode = 'PT423';
      end if;
      if v_part.amount > v_left then
        raise exception 'move_money_to_category: the category has % left', greatest(v_left, 0) using errcode = 'PT423';
      end if;
      update public.allocations set amount_pence = amount_pence - v_part.amount
      where user_id = uid and period_id = v_period.id and category_id = v_part.category_id;
      v_parts := v_parts || jsonb_build_object('category_id', v_part.category_id, 'amount_pence', v_part.amount);
    else
      perform 1 from public.funds where id = v_part.fund_id and user_id = uid and kind = 'saving' for update;
      if not found then
        raise exception 'move_money_to_category: unknown savings fund' using errcode = 'PT404';
      end if;
      v_balance := private.fund_balance(uid, v_part.fund_id);
      if v_part.amount > v_balance then
        raise exception 'move_money_to_category: the fund holds %', greatest(v_balance, 0) using errcode = 'PT402';
      end if;
      insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
      values (uid, v_part.fund_id, p_today, 'withdrawal', v_part.amount,
              'Moved to ' || to_char(v_period.start_date, 'FMMonth') || ' spending')
      returning id into v_movement;
      update public.budget_periods set unassigned_carry_pence = unassigned_carry_pence + v_part.amount
      where id = v_period.id and user_id = uid;
      insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
      values (uid, v_period.id, v_part.fund_id, v_part.amount, 'from_fund')
      returning id into v_adjustment;
      v_parts := v_parts || jsonb_build_object('fund_id', v_part.fund_id, 'amount_pence', v_part.amount,
                                               'movement_id', v_movement, 'adjustment_id', v_adjustment);
    end if;
  end loop;

  update public.allocations set amount_pence = amount_pence + v_total
  where user_id = uid and period_id = v_period.id and category_id = p_category_id;

  insert into public.category_moves (user_id, period_id, category_id, parts)
  values (uid, v_period.id, p_category_id, v_parts)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.move_money_to_category(uuid, date, uuid, jsonb) from public, anon;
grant execute on function public.move_money_to_category(uuid, date, uuid, jsonb) to authenticated;

create function public.undo_move_money_to_category(p_move_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_move public.category_moves;
  v_part record;
  v_total bigint;
  v_count int;
  v_undo jsonb := '[]';
  v_adjustment uuid;
begin
  if uid is null then
    raise exception 'undo_move_money_to_category: not signed in' using errcode = '42501';
  end if;

  perform 1 from public.profiles where user_id = uid for update;
  select * into v_move from public.category_moves where id = p_move_id and user_id = uid for update;
  if not found then
    raise exception 'undo_move_money_to_category: no such move' using errcode = 'P0002';
  end if;
  if v_move.undone_at is not null then
    raise exception 'undo_move_money_to_category: already undone' using errcode = 'PT409';
  end if;
  -- A reviewed or closed budget has settled its result (record_leftover, close_cash) with this money in
  -- it; undoing now would count it twice, as 0027 found for undo_leftover.
  perform 1 from public.budget_periods
  where id = v_move.period_id and user_id = uid and reviewed_at is null and not closed_unreviewed
  for update;
  if not found then
    raise exception 'undo_move_money_to_category: this budget has ended' using errcode = 'PT409';
  end if;

  select coalesce(sum((e.v ->> 'amount_pence')::bigint), 0) into v_total from jsonb_array_elements(v_move.parts) as e (v);

  -- The category must still hold what came in; anything less means it changed since.
  update public.allocations set amount_pence = amount_pence - v_total
  where user_id = uid and period_id = v_move.period_id and category_id = v_move.category_id and amount_pence >= v_total;
  if not found then
    raise exception 'undo_move_money_to_category: the category changed' using errcode = 'PT409';
  end if;

  for v_part in
    select (e.v ->> 'category_id')::uuid as category_id, (e.v ->> 'amount_pence')::bigint as amount,
           (e.v ->> 'movement_id')::uuid as movement_id, (e.v ->> 'adjustment_id')::uuid as adjustment_id
    from jsonb_array_elements(v_move.parts) as e (v)
  loop
    if v_part.category_id is not null then
      update public.allocations set amount_pence = amount_pence + v_part.amount
      where user_id = uid and period_id = v_move.period_id and category_id = v_part.category_id;
      get diagnostics v_count = row_count;
    else
      delete from public.fund_movements
      where id = v_part.movement_id and user_id = uid and kind = 'withdrawal' and amount_pence = v_part.amount;
      get diagnostics v_count = row_count;
      if v_count = 1 then
        select count(*) into v_count from public.carry_adjustments
        where id = v_part.adjustment_id and user_id = uid and period_id = v_move.period_id
          and reason = 'from_fund' and amount_pence = v_part.amount;
      end if;
      if v_count = 1 then
        insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
        select uid, v_move.period_id, a.fund_id, -v_part.amount, 'to_fund'
        from public.carry_adjustments a where a.id = v_part.adjustment_id
        returning id into v_adjustment;
        v_undo := v_undo || to_jsonb(v_adjustment);
        update public.budget_periods set unassigned_carry_pence = unassigned_carry_pence - v_part.amount
        where id = v_move.period_id and user_id = uid;
      end if;
    end if;
    if v_count <> 1 then
      raise exception 'undo_move_money_to_category: a part of the move is gone' using errcode = 'PT409';
    end if;
  end loop;

  update public.category_moves set undone_at = now(), undo_adjustments = v_undo where id = v_move.id;
end;
$$;

revoke execute on function public.undo_move_money_to_category(uuid) from public, anon;
grant execute on function public.undo_move_money_to_category(uuid) to authenticated;
