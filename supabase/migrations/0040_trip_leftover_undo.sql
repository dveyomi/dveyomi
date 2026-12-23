-- 0040: Task 11 (H · Trips). Where a trip's leftover went and what happened to its cash, each with an
-- exact Undo (H4-2, H4-3, H4-8, H4-3c, H4-5b); when a trip's budget was set, for its saving pace (H2-2,
-- H2-3); and Add money to a fund with an Undo (FA1, from a trip's H3-10).
--
-- trips.budget_set_on: the day the trip got its budget. A coming trip's saving is behind (H2-3) when its
-- pot holds less than an even pace from that day to the start would have it hold. Set by a trigger when
-- a trip gets a budget; trips that already have one start from today.
--
-- trip_leftovers: one row per trip whose leftover was moved, holding what Undo takes back.
--   move_trip_leftover(trip, to_fund, today) moves everything still in an ended trip's pot to a saving
--   fund (a withdrawal noted "To <fund>" and a contribution noted "From <fund>", as move_between_funds)
--   or, with no fund, into the budget that holds today (a withdrawal and a 'from_fund' carry adjustment,
--   as withdraw_from_fund). It marks the leftover handled and returns the amount moved (0 when the pot
--   was empty: only the mark). Refuses: 42501 not signed in; 22023 bad input, or the trip hasn't ended;
--   PT404 not the caller's trip or fund; PT409 handled already, or the trip has no pot; P0002 no budget
--   holds today (moving into this month's budget).
--   undo_trip_leftover(trip) puts the money back in the pot exactly: both movements are deleted, or the
--   withdrawal is deleted and the money leaves the budget again (a 'to_fund' adjustment, as 0035's undo,
--   since carry adjustments are append-only). The trip is "not handled" again. Refuses PT409 with
--   nothing to undo, PT402 when the fund no longer holds what went in.
--
-- trip_cash_answers: what happened to a trip's leftover cash (H4-8), one row per trip and currency.
--   A trip's cash is only its own (private.trip_cash_left): withdrawals with its money, dated inside it,
--   or drawn on by its cash expenses. trip_cash(trip) lists what's left per currency not answered yet.
--   answer_trip_cash(trip, currency, answer, category, today, name):
--     'kept'      nothing changes: the cash stays in its pot for the next trip;
--     'exchanged' the trip's cash is written off its withdrawals at the rate it was bought (no gain or loss);
--     'spent'     one cash expense of the trip's cash, dated the trip's last day, in p_category_id.
--   Refuses: 42501; 22023 bad input or the trip hasn't ended; PT404 not the caller's trip; PT409
--   that currency answered already; PT412 no cash of the trip's left in that currency.
--   undo_trip_cash_answer(trip, currency) puts the cash back exactly: the write-offs are taken off again
--   or the expense is deleted. Refuses PT409 with nothing to undo, or when the cash it wrote off has
--   since changed (a write-off would go below zero).
--
-- add_trip_stop(trip, place, flag, start, end): adds a stop in one go. A stop starting inside an earlier
--   one and running past its end ends that one the day before (H3-17); any other stop sharing a day is
--   refused (PT409, DETAIL its place), so no two stops share a day. A stop outside the trip's dates makes
--   the trip longer (23P01 when that overlaps another trip). 42501, 22023, PT404 as above.
--
-- Deleting a trip turns its pot back into an ordinary saving pot (kind 'saving'), so it isn't left under
--   Saving's Trips with no trip behind it and can be turned into a trip again (H4-7).
--
-- fund_additions: add_money_to_fund is add_to_fund (0021), the same checks and writes, returning an id; undo_add_money_to_fund(id)
--   deletes the contribution and, when it came from this month's spending money, puts the money back
--   (a 'from_fund' adjustment). Refuses PT409 when undone already or the fund now holds less.
--
-- All security invoker with an empty search_path, callable only by signed-in users.

alter table public.trips add column budget_set_on date;
update public.trips set budget_set_on = current_date where budget_pence is not null;

-- Set when a trip gets a budget (on insert, or a budget added later), cleared when it loses it.
create function private.trips_budget_set_on()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.budget_pence is null then
    new.budget_set_on := null;
  elsif tg_op = 'INSERT' or old.budget_pence is null then
    new.budget_set_on := coalesce(new.budget_set_on, current_date);
  end if;
  return new;
end;
$$;

create trigger trips_budget_set_on before insert or update of budget_pence on public.trips
  for each row execute function private.trips_budget_set_on();

-- trip_leftovers -----------------------------------------------------------------------

create table public.trip_leftovers (
  trip_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount_pence bigint not null check (amount_pence between 1 and 1000000000),
  -- The saving fund it went to; null for this month's budget.
  fund_id uuid,
  period_id uuid,
  withdrawal_id uuid not null,
  contribution_id uuid,
  adjustment_id uuid,
  created_at timestamptz not null default now(),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade,
  foreign key (fund_id, user_id) references public.funds (id, user_id) on delete set null (fund_id)
);
create index trip_leftovers_user_idx on public.trip_leftovers (user_id);
create index trip_leftovers_fund_idx on public.trip_leftovers (fund_id, user_id);

alter table public.trip_leftovers enable row level security;
revoke all on public.trip_leftovers from anon, authenticated;
grant select, insert, delete on public.trip_leftovers to authenticated;
create policy "trip_leftovers: owner select" on public.trip_leftovers for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "trip_leftovers: owner insert" on public.trip_leftovers for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "trip_leftovers: owner delete" on public.trip_leftovers for delete to authenticated
  using ((select auth.uid()) = user_id);

create function public.move_trip_leftover(p_trip_id uuid, p_to_fund_id uuid, p_today date)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_trip public.trips;
  v_from text;
  v_to text;
  v_period public.budget_periods;
  v_amount bigint;
  v_withdrawal uuid;
  v_contribution uuid;
  v_adjustment uuid;
begin
  if uid is null then
    raise exception 'move_trip_leftover: not signed in' using errcode = '42501';
  end if;
  if p_trip_id is null or p_today is null or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'move_trip_leftover: a trip and today''s date are needed' using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;
  select * into v_trip from public.trips where id = p_trip_id and user_id = uid for update;
  if not found then
    raise exception 'move_trip_leftover: unknown trip' using errcode = 'PT404';
  end if;
  if v_trip.end_date >= p_today then
    raise exception 'move_trip_leftover: the trip hasn''t ended' using errcode = '22023';
  end if;
  if v_trip.fund_id is null or v_trip.leftover_handled_at is not null then
    raise exception 'move_trip_leftover: nothing to move' using errcode = 'PT409';
  end if;

  perform 1 from public.funds where user_id = uid and id in (v_trip.fund_id, p_to_fund_id) order by id for update;
  select name into v_from from public.funds where user_id = uid and id = v_trip.fund_id;
  if p_to_fund_id is not null then
    if p_to_fund_id = v_trip.fund_id then
      raise exception 'move_trip_leftover: choose a different fund' using errcode = '22023';
    end if;
    select name into v_to from public.funds where user_id = uid and id = p_to_fund_id;
    if v_to is null then
      raise exception 'move_trip_leftover: unknown fund' using errcode = 'PT404';
    end if;
  end if;

  v_amount := greatest(private.fund_balance(uid, v_trip.fund_id), 0);
  update public.trips set leftover_handled_at = now() where id = v_trip.id;
  if v_amount = 0 then
    return 0;
  end if;

  if p_to_fund_id is not null then
    insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
    values (uid, v_trip.fund_id, p_today, 'withdrawal', v_amount, private.movement_note('To ' || v_to, null))
    returning id into v_withdrawal;
    insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
    values (uid, p_to_fund_id, p_today, 'contribution', v_amount, private.movement_note('From ' || v_from, null))
    returning id into v_contribution;
  else
    select * into v_period from public.budget_periods
    where user_id = uid and p_today between start_date and end_date
    for update;
    if not found then
      raise exception 'move_trip_leftover: no budget holds today' using errcode = 'P0002';
    end if;
    insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
    values (uid, v_trip.fund_id, p_today, 'withdrawal', v_amount,
            private.movement_note('Moved to ' || to_char(v_period.start_date, 'FMMonth') || ' spending', null))
    returning id into v_withdrawal;
    update public.budget_periods set unassigned_carry_pence = unassigned_carry_pence + v_amount
    where id = v_period.id and user_id = uid;
    insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
    values (uid, v_period.id, v_trip.fund_id, v_amount, 'from_fund')
    returning id into v_adjustment;
  end if;

  insert into public.trip_leftovers (trip_id, user_id, amount_pence, fund_id, period_id, withdrawal_id, contribution_id, adjustment_id)
  values (v_trip.id, uid, v_amount, p_to_fund_id, v_period.id, v_withdrawal, v_contribution, v_adjustment);
  return v_amount;
end;
$$;

revoke execute on function public.move_trip_leftover(uuid, uuid, date) from public, anon;
grant execute on function public.move_trip_leftover(uuid, uuid, date) to authenticated;

create function public.undo_trip_leftover(p_trip_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_trip public.trips;
  v_left public.trip_leftovers;
begin
  if uid is null then
    raise exception 'undo_trip_leftover: not signed in' using errcode = '42501';
  end if;
  perform 1 from public.profiles where user_id = uid for update;
  select * into v_trip from public.trips where id = p_trip_id and user_id = uid for update;
  if not found then
    raise exception 'undo_trip_leftover: unknown trip' using errcode = 'PT404';
  end if;
  if v_trip.leftover_handled_at is null then
    raise exception 'undo_trip_leftover: nothing to undo' using errcode = 'PT409';
  end if;

  select * into v_left from public.trip_leftovers where trip_id = v_trip.id and user_id = uid;
  if found then
    if not exists (select 1 from public.fund_movements where id = v_left.withdrawal_id and user_id = uid) then
      raise exception 'undo_trip_leftover: the move has changed since' using errcode = 'PT409';
    end if;
    if v_left.contribution_id is not null then
      perform 1 from public.funds where user_id = uid and id = v_left.fund_id for update;
      if not exists (select 1 from public.fund_movements where id = v_left.contribution_id and user_id = uid)
         or private.fund_balance(uid, v_left.fund_id) < v_left.amount_pence then
        raise exception 'undo_trip_leftover: the fund no longer holds it' using errcode = 'PT402';
      end if;
      delete from public.fund_movements where id = v_left.contribution_id and user_id = uid;
    elsif v_left.period_id is not null then
      perform 1 from public.budget_periods where id = v_left.period_id and user_id = uid for update;
      update public.budget_periods set unassigned_carry_pence = unassigned_carry_pence - v_left.amount_pence
      where id = v_left.period_id and user_id = uid;
      insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
      values (uid, v_left.period_id, v_trip.fund_id, -v_left.amount_pence, 'to_fund');
    elsif v_left.fund_id is null then
      -- The fund it went to was deleted since: the money went with it.
      raise exception 'undo_trip_leftover: the fund it went to is gone' using errcode = 'PT402';
    end if;
    delete from public.fund_movements where id = v_left.withdrawal_id and user_id = uid;
    delete from public.trip_leftovers where trip_id = v_trip.id and user_id = uid;
  end if;
  update public.trips set leftover_handled_at = null where id = v_trip.id;
end;
$$;

revoke execute on function public.undo_trip_leftover(uuid) from public, anon;
grant execute on function public.undo_trip_leftover(uuid) to authenticated;

-- trip_cash_answers --------------------------------------------------------------------

create table public.trip_cash_answers (
  trip_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  answer text not null check (answer in ('kept', 'exchanged', 'spent')),
  -- What was left when it was answered, in the currency and in pounds at the rate it was bought.
  local_amount bigint not null check (local_amount >= 1),
  home_amount bigint not null check (home_amount >= 0),
  -- 'spent': the expense it wrote. 'exchanged': [{"withdrawal_id", "local"}] it wrote off.
  transaction_id uuid,
  written_off jsonb not null default '[]' check (jsonb_typeof(written_off) = 'array'),
  created_at timestamptz not null default now(),
  primary key (trip_id, currency),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade,
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete set null (transaction_id)
);
create index trip_cash_answers_user_idx on public.trip_cash_answers (user_id);
create index trip_cash_answers_transaction_idx on public.trip_cash_answers (transaction_id, user_id);

alter table public.trip_cash_answers enable row level security;
revoke all on public.trip_cash_answers from anon, authenticated;
grant select, insert, delete on public.trip_cash_answers to authenticated;
create policy "trip_cash_answers: owner select" on public.trip_cash_answers for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "trip_cash_answers: owner insert" on public.trip_cash_answers for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "trip_cash_answers: owner delete" on public.trip_cash_answers for delete to authenticated
  using ((select auth.uid()) = user_id);

-- The trip's own withdrawals with cash left: taken out with its money (its fund, or tied to it), dated
-- inside it (unless with another trip's money), or drawn on by a cash expense in the trip (cash kept from
-- an earlier trip and spent on this one is this trip's now). Cash bought before it for something else
-- isn't.
create function private.trip_cash_left(p_user_id uuid, p_trip_id uuid, p_currency text)
returns table (id uuid, left_local bigint, left_home bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.left_local, c.left_home
  from public.trips t
  cross join lateral private.cash_left(p_user_id, p_currency) c
  join public.cash_withdrawals w on w.id = c.id and w.user_id = p_user_id
  where t.id = p_trip_id and t.user_id = p_user_id and c.left_local > 0
    and (w.trip_id = t.id
         or (t.fund_id is not null and w.fund_id = t.fund_id)
         or (w.date between t.start_date and t.end_date
             and not exists (select 1 from public.trips o
                             where o.user_id = p_user_id and o.id <> t.id and o.fund_id = w.fund_id))
         or exists (select 1 from public.cash_spends s
                    join public.transactions x on x.id = s.transaction_id and x.user_id = s.user_id
                    where s.withdrawal_id = w.id and s.user_id = p_user_id
                      and ((not x.trip_override and x.date between t.start_date and t.end_date)
                           or (x.trip_override and x.trip_id = t.id))))
$$;

revoke execute on function private.trip_cash_left(uuid, uuid, text) from public, anon;
grant execute on function private.trip_cash_left(uuid, uuid, text) to authenticated;

-- What the trip's cash still holds, a row per currency not answered yet, the most (in pounds) first.
create function public.trip_cash(p_trip_id uuid)
returns table (currency text, left_local bigint, left_home bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select cur.currency, sum(c.left_local)::bigint, sum(c.left_home)::bigint
  from (select distinct w.currency from public.cash_withdrawals w where w.user_id = (select auth.uid())) cur
  cross join lateral private.trip_cash_left((select auth.uid()), p_trip_id, cur.currency) c
  where not exists (select 1 from public.trip_cash_answers a
                    where a.trip_id = p_trip_id and a.currency = cur.currency and a.user_id = (select auth.uid()))
  group by cur.currency
  having sum(c.left_local) > 0
  order by sum(c.left_home) desc, cur.currency
$$;

revoke execute on function public.trip_cash(uuid) from public, anon;
grant execute on function public.trip_cash(uuid) to authenticated;

create function public.answer_trip_cash(
  p_trip_id uuid,
  p_currency text,
  p_answer text,
  p_category_id uuid,
  p_today date,
  p_name text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_trip public.trips;
  v_parts jsonb;
  v_local bigint;
  v_home bigint;
  v_txn uuid;
  v_off jsonb := '[]';
begin
  if uid is null then
    raise exception 'answer_trip_cash: not signed in' using errcode = '42501';
  end if;
  if p_trip_id is null or p_currency is null or p_currency !~ '^[A-Z]{3}$'
     or p_answer is null or p_answer not in ('kept', 'exchanged', 'spent')
     or p_today is null or p_today not between current_date - 1 and current_date + 1
     or (p_answer = 'spent' and (p_category_id is null or p_name is null)) then
    raise exception 'answer_trip_cash: a trip, a currency, kept, exchanged or spent, and for spent a category and a name are needed'
      using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;
  select * into v_trip from public.trips where id = p_trip_id and user_id = uid for update;
  if not found then
    raise exception 'answer_trip_cash: unknown trip' using errcode = 'PT404';
  end if;
  if v_trip.end_date >= p_today then
    raise exception 'answer_trip_cash: the trip hasn''t ended' using errcode = '22023';
  end if;
  if exists (select 1 from public.trip_cash_answers where trip_id = v_trip.id and currency = p_currency and user_id = uid) then
    raise exception 'answer_trip_cash: answered already' using errcode = 'PT409';
  end if;

  perform 1 from public.cash_withdrawals where user_id = uid and currency = p_currency order by id for update;
  -- Only the trip's own cash: [{withdrawal_id, local, home}], all that is left of each.
  select coalesce(jsonb_agg(jsonb_build_object('withdrawal_id', c.id, 'local', c.left_local, 'home', c.left_home) order by c.id), '[]'),
         coalesce(sum(c.left_local), 0), coalesce(sum(c.left_home), 0)
  into v_parts, v_local, v_home
  from private.trip_cash_left(uid, v_trip.id, p_currency) c;
  if v_local = 0 then
    raise exception 'answer_trip_cash: no cash left' using errcode = 'PT412';
  end if;

  if p_answer = 'spent' then
    -- save_expense prices cash oldest first from every withdrawal; the trip's own parts replace them.
    v_txn := public.save_expense(p_name, 1, v_trip.end_date, null, p_category_id,
                                 p_paid_with => 'cash', p_cash_currency => p_currency, p_cash_amount => v_local);
    delete from public.cash_spends where transaction_id = v_txn and user_id = uid;
    insert into public.cash_spends (user_id, transaction_id, withdrawal_id, local_amount, home_amount)
    select uid, v_txn, (e ->> 'withdrawal_id')::uuid, (e ->> 'local')::bigint, (e ->> 'home')::bigint
    from jsonb_array_elements(v_parts) as e;
    update public.transactions set amount_pence = greatest(v_home, 1) where id = v_txn and user_id = uid;
  elsif p_answer = 'exchanged' then
    select coalesce(jsonb_agg(jsonb_build_object('withdrawal_id', e ->> 'withdrawal_id', 'local', (e ->> 'local')::bigint)), '[]') into v_off
    from jsonb_array_elements(v_parts) as e;
    update public.cash_withdrawals w
    set written_off = w.written_off + (e ->> 'local')::bigint
    from jsonb_array_elements(v_parts) as e
    where w.id = (e ->> 'withdrawal_id')::uuid and w.user_id = uid;
  end if;

  insert into public.trip_cash_answers (trip_id, user_id, currency, answer, local_amount, home_amount, transaction_id, written_off)
  values (v_trip.id, uid, p_currency, p_answer, v_local, v_home, v_txn, v_off);
end;
$$;

revoke execute on function public.answer_trip_cash(uuid, text, text, uuid, date, text) from public, anon;
grant execute on function public.answer_trip_cash(uuid, text, text, uuid, date, text) to authenticated;

create function public.undo_trip_cash_answer(p_trip_id uuid, p_currency text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_answer public.trip_cash_answers;
  v_part jsonb;
  v_changed int;
begin
  if uid is null then
    raise exception 'undo_trip_cash_answer: not signed in' using errcode = '42501';
  end if;
  perform 1 from public.profiles where user_id = uid for update;
  select * into v_answer from public.trip_cash_answers where trip_id = p_trip_id and currency = p_currency and user_id = uid;
  if not found then
    raise exception 'undo_trip_cash_answer: nothing to undo' using errcode = 'PT409';
  end if;

  if v_answer.answer = 'spent' then
    if v_answer.transaction_id is null then
      raise exception 'undo_trip_cash_answer: the expense has gone since' using errcode = 'PT409';
    end if;
    delete from public.transactions where id = v_answer.transaction_id and user_id = uid;
  elsif v_answer.answer = 'exchanged' then
    perform 1 from public.cash_withdrawals where user_id = uid and currency = v_answer.currency order by id for update;
    for v_part in select * from jsonb_array_elements(v_answer.written_off) loop
      update public.cash_withdrawals
      set written_off = written_off - (v_part ->> 'local')::bigint
      where id = (v_part ->> 'withdrawal_id')::uuid and user_id = uid
        and written_off >= (v_part ->> 'local')::bigint;
      get diagnostics v_changed = row_count;
      if v_changed = 0 then
        raise exception 'undo_trip_cash_answer: the cash has changed since' using errcode = 'PT409';
      end if;
    end loop;
  end if;
  delete from public.trip_cash_answers where trip_id = p_trip_id and currency = p_currency and user_id = uid;
end;
$$;

revoke execute on function public.undo_trip_cash_answer(uuid, text) from public, anon;
grant execute on function public.undo_trip_cash_answer(uuid, text) to authenticated;

-- add_trip_stop --------------------------------------------------------------------------

create function public.add_trip_stop(p_trip_id uuid, p_place text, p_flag text, p_start date, p_end date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_trip public.trips;
  v_clash public.trip_stops;
  v_id uuid;
begin
  if uid is null then
    raise exception 'add_trip_stop: not signed in' using errcode = '42501';
  end if;
  if p_trip_id is null or p_place is null or p_start is null or p_end is null or p_end < p_start then
    raise exception 'add_trip_stop: a trip, a place and dates in order are needed' using errcode = '22023';
  end if;
  perform 1 from public.profiles where user_id = uid for update;
  select * into v_trip from public.trips where id = p_trip_id and user_id = uid for update;
  if not found then
    raise exception 'add_trip_stop: unknown trip' using errcode = 'PT404';
  end if;
  perform 1 from public.trip_stops where trip_id = v_trip.id and user_id = uid order by id for update;

  -- Any stop sharing a day that the new one doesn't simply follow on from is refused, by name.
  select * into v_clash from public.trip_stops s
  where s.trip_id = v_trip.id and s.user_id = uid
    and s.start_date <= p_end and s.end_date >= p_start
    and not (s.start_date < p_start and s.end_date <= p_end)
  order by s.start_date
  limit 1;
  if found then
    raise exception 'add_trip_stop: the dates overlap another stop' using errcode = 'PT409', detail = v_clash.place;
  end if;
  -- One starting inside an earlier stop and running past its end ends that one the day before (H3-17).
  update public.trip_stops
  set end_date = p_start - 1
  where trip_id = v_trip.id and user_id = uid and start_date < p_start and end_date >= p_start;

  -- A stop outside the trip's dates makes the trip longer (23P01 if that overlaps another trip).
  if p_start < v_trip.start_date or p_end > v_trip.end_date then
    update public.trips
    set start_date = least(start_date, p_start), end_date = greatest(end_date, p_end)
    where id = v_trip.id and user_id = uid;
  end if;

  insert into public.trip_stops (trip_id, user_id, place, flag, start_date, end_date)
  values (v_trip.id, uid, p_place, p_flag, p_start, p_end)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.add_trip_stop(uuid, text, text, date, date) from public, anon;
grant execute on function public.add_trip_stop(uuid, text, text, date, date) to authenticated;

-- Deleting a trip keeps its money as an ordinary saving pot (H4-7): it leaves Saving's Trips group and
-- can be turned into a trip again. Calls no private function by name (AGENTS.md). Only for a trip deleted
-- itself (trigger depth 0): when an account is deleted its trips go by cascade, with its funds, as the
-- auth server's role, which may not write funds.
create function private.trip_deleted_fund_saving()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.fund_id is not null then
    update public.funds set kind = 'saving' where id = old.fund_id and user_id = old.user_id and kind = 'trip';
  end if;
  return old;
end;
$$;

create trigger trips_deleted_fund_saving after delete on public.trips
  for each row when (pg_trigger_depth() < 1) execute function private.trip_deleted_fund_saving();

-- fund_additions -----------------------------------------------------------------------

create table public.fund_additions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fund_id uuid not null,
  movement_id uuid not null,
  amount_pence bigint not null check (amount_pence between 1 and 1000000000),
  period_id uuid,
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  foreign key (fund_id, user_id) references public.funds (id, user_id) on delete cascade
);
create index fund_additions_user_idx on public.fund_additions (user_id);
create index fund_additions_fund_idx on public.fund_additions (fund_id, user_id);

alter table public.fund_additions enable row level security;
revoke all on public.fund_additions from anon, authenticated;
grant select, insert, update on public.fund_additions to authenticated;
create policy "fund_additions: owner select" on public.fund_additions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "fund_additions: owner insert" on public.fund_additions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "fund_additions: owner update" on public.fund_additions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.add_money_to_fund(
  p_fund_id uuid,
  p_date date,
  p_amount_pence bigint,
  p_note text default null,
  p_from_period_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period public.budget_periods;
  v_prefix text;
  v_movement uuid;
  v_id uuid;
begin
  -- add_to_fund (0021), returning what Undo needs.
  if uid is null then
    raise exception 'add_money_to_fund: not signed in' using errcode = '42501';
  end if;
  if p_date is null or p_amount_pence is null or p_amount_pence not between 1 and 1000000000
     or char_length(p_note) > 200 then
    raise exception 'add_money_to_fund: a date, an amount of 1p to £10m and a note of up to 200 are needed'
      using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;
  perform 1 from public.funds where id = p_fund_id and user_id = uid for update;
  if not found then
    raise exception 'add_money_to_fund: unknown fund' using errcode = 'PT404';
  end if;

  if p_from_period_id is not null then
    select * into v_period from public.budget_periods where id = p_from_period_id and user_id = uid for update;
    if not found then
      raise exception 'add_money_to_fund: unknown period' using errcode = 'PT404';
    end if;
    v_prefix := 'From ' || to_char(v_period.start_date, 'FMMonth') || ' spending';
  end if;

  insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
  values (uid, p_fund_id, p_date, 'contribution', p_amount_pence, private.movement_note(v_prefix, p_note))
  returning id into v_movement;

  if p_from_period_id is not null then
    update public.budget_periods
    set unassigned_carry_pence = unassigned_carry_pence - p_amount_pence
    where id = v_period.id and user_id = uid;
    insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
    values (uid, v_period.id, p_fund_id, -p_amount_pence, 'to_fund');
  end if;

  insert into public.fund_additions (user_id, fund_id, movement_id, amount_pence, period_id)
  values (uid, p_fund_id, v_movement, p_amount_pence, p_from_period_id)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.add_money_to_fund(uuid, date, bigint, text, uuid) from public, anon;
grant execute on function public.add_money_to_fund(uuid, date, bigint, text, uuid) to authenticated;

create function public.undo_add_money_to_fund(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_add public.fund_additions;
begin
  if uid is null then
    raise exception 'undo_add_money_to_fund: not signed in' using errcode = '42501';
  end if;
  perform 1 from public.profiles where user_id = uid for update;
  select * into v_add from public.fund_additions where id = p_id and user_id = uid;
  if not found or v_add.undone_at is not null then
    raise exception 'undo_add_money_to_fund: nothing to undo' using errcode = 'PT409';
  end if;
  perform 1 from public.funds where id = v_add.fund_id and user_id = uid for update;
  if not exists (select 1 from public.fund_movements where id = v_add.movement_id and user_id = uid)
     or private.fund_balance(uid, v_add.fund_id) < v_add.amount_pence then
    raise exception 'undo_add_money_to_fund: the fund no longer holds it' using errcode = 'PT409';
  end if;
  delete from public.fund_movements where id = v_add.movement_id and user_id = uid;
  if v_add.period_id is not null then
    perform 1 from public.budget_periods where id = v_add.period_id and user_id = uid for update;
    update public.budget_periods set unassigned_carry_pence = unassigned_carry_pence + v_add.amount_pence
    where id = v_add.period_id and user_id = uid;
    insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
    values (uid, v_add.period_id, v_add.fund_id, v_add.amount_pence, 'from_fund');
  end if;
  update public.fund_additions set undone_at = now() where id = v_add.id;
end;
$$;

revoke execute on function public.undo_add_money_to_fund(uuid) from public, anon;
grant execute on function public.undo_add_money_to_fund(uuid) to authenticated;
