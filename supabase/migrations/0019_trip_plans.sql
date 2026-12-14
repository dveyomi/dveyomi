-- Trips you can plan and save for (spec 2026-12-13, step 5).
--
-- trips.flag            an emoji flag (or a plane), picked from the name.
-- trips.budget_pence    optional: everything the trip should cost, all in.
-- trips.fund_id         the trip's own money: a fund of kind 'trip'. Expenses paid
--                       from it stay out of the monthly budget, like any fund.
--                       Deleting the trip keeps the fund (money is never deleted).
-- trips.leftover_handled_at  when "what's left after the trip" was answered.
-- trip_costs            known costs (flights, a stay…): planned, and paid once booked.
-- trip_stops            places inside one trip (multi-stop, option A).
-- cash_withdrawals.trip_id  the trip cash was taken out for.

alter table public.trips
  add column flag text check (flag is null or char_length(flag) between 1 and 16),
  add column budget_pence bigint check (budget_pence is null or budget_pence between 1 and 1000000000),
  add column fund_id uuid,
  add column leftover_handled_at timestamptz,
  add foreign key (fund_id, user_id) references public.funds (id, user_id) on delete set null (fund_id);

create table public.trip_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trip_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  icon text check (icon is null or icon ~ '^[a-z][a-z-]{0,29}$'),
  planned_pence bigint not null check (planned_pence between 0 and 1000000000),
  paid_pence bigint check (paid_pence is null or paid_pence between 0 and 1000000000),
  booked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade
);
create index trip_costs_trip_idx on public.trip_costs (trip_id, user_id);

create table public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trip_id uuid not null,
  place text not null check (char_length(btrim(place)) between 1 and 50),
  flag text check (flag is null or char_length(flag) between 1 and 16),
  start_date date not null,
  end_date date not null,
  check (end_date >= start_date),
  unique (id, user_id),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade
);
create index trip_stops_trip_idx on public.trip_stops (trip_id, user_id, start_date);

alter table public.cash_withdrawals
  add column trip_id uuid,
  add foreign key (trip_id, user_id) references public.trips (id, user_id) on delete set null (trip_id);

do $$
declare t text;
begin
  foreach t in array array['trip_costs', 'trip_stops'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "%s: owner select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t, t);
    execute format('create policy "%s: owner insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t, t);
    execute format('create policy "%s: owner update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t, t);
    execute format('create policy "%s: owner delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t, t);
  end loop;
end $$;

-- Cash taken out with a trip's money (14 Dec, option A) -----------------------------------------
-- cash_withdrawals.fund_id: the pounds for this cash came out of a fund (a trip's money). A cash
-- expense is paid from the fund of the withdrawal that covers most of it, so it stays out of the
-- monthly budget and brings the trip's money down, like any fund-paid expense. The two triggers
-- keep transactions.fund_id in step whenever a cash expense's cash or a withdrawal's fund changes.
alter table public.cash_withdrawals
  add column fund_id uuid,
  add foreign key (fund_id, user_id) references public.funds (id, user_id) on delete set null (fund_id);
create index cash_withdrawals_fund_idx on public.cash_withdrawals (fund_id, user_id) where fund_id is not null;

alter table public.transactions
  drop constraint transactions_cash_not_fund_or_recurring,
  add constraint transactions_cash_not_recurring check (paid_with = 'card' or recurring_rule_id is null);

create function private.sync_cash_fund(p_transaction_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.transactions t
  set fund_id = (
    select w.fund_id
    from public.cash_spends s
    join public.cash_withdrawals w on w.id = s.withdrawal_id and w.user_id = s.user_id
    where s.transaction_id = t.id and s.user_id = t.user_id
    order by s.home_amount desc, s.withdrawal_id
    limit 1
  )
  where t.id = p_transaction_id and t.paid_with = 'cash';
$$;

create function private.cash_spends_sync_fund()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Supabase Auth deleting an account: everything of the user's goes by cascade (as carry_late_changes).
  if current_user = 'supabase_auth_admin' then
    return null;
  end if;
  perform private.sync_cash_fund(case when tg_op = 'DELETE' then old.transaction_id else new.transaction_id end);
  return null;
end;
$$;
create trigger cash_spends_sync_fund
  after insert or delete on public.cash_spends
  for each row execute function private.cash_spends_sync_fund();

create function private.cash_withdrawals_sync_fund()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user = 'supabase_auth_admin' then
    return null;
  end if;
  perform private.sync_cash_fund(s.transaction_id)
  from public.cash_spends s
  where s.withdrawal_id = new.id and s.user_id = new.user_id;
  return null;
end;
$$;
create trigger cash_withdrawals_sync_fund
  after update of fund_id on public.cash_withdrawals
  for each row when (old.fund_id is distinct from new.fund_id)
  execute function private.cash_withdrawals_sync_fund();

-- convert_fund_to_trip -------------------------------------------------------------------------
-- "Turn your Taiwan fund into the trip" (board 2e), in one step: the fund becomes the trip's
-- money; the chosen expenses move into it (card ones directly, cash ones by moving the
-- withdrawals their cash came from); things already paid outside the app become booked costs.
-- The trip's budget, if it has none, is p_budget_pence (what the fund holds plus those costs).
create function public.convert_fund_to_trip(
  p_fund_id uuid,
  p_trip_id uuid,
  p_transaction_ids uuid[],
  p_already_paid jsonb,
  p_budget_pence bigint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'convert_fund_to_trip: not signed in' using errcode = '42501';
  end if;
  if p_fund_id is null or p_trip_id is null or p_budget_pence is null or p_budget_pence not between 1 and 1000000000
     or coalesce(array_length(p_transaction_ids, 1), 0) > 5000
     or jsonb_typeof(coalesce(p_already_paid, '[]')) <> 'array' or jsonb_array_length(coalesce(p_already_paid, '[]')) > 20 then
    raise exception 'convert_fund_to_trip: a fund, a trip and a budget are needed' using errcode = '22023';
  end if;
  update public.funds set kind = 'trip' where id = p_fund_id and user_id = uid and kind = 'saving';
  if not found then
    raise exception 'convert_fund_to_trip: no such fund' using errcode = 'P0002';
  end if;
  update public.trips set fund_id = p_fund_id, budget_pence = coalesce(budget_pence, p_budget_pence)
  where id = p_trip_id and user_id = uid and fund_id is null;
  if not found then
    raise exception 'convert_fund_to_trip: no such trip, or it has money already' using errcode = 'P0002';
  end if;

  update public.transactions
  set fund_id = p_fund_id
  where user_id = uid and id = any (coalesce(p_transaction_ids, '{}')) and paid_with = 'card' and fund_id is null;
  update public.cash_withdrawals w
  set fund_id = p_fund_id
  where w.user_id = uid and w.fund_id is null and exists (
    select 1 from public.cash_spends s
    where s.withdrawal_id = w.id and s.user_id = uid and s.transaction_id = any (coalesce(p_transaction_ids, '{}')));

  insert into public.trip_costs (user_id, trip_id, name, planned_pence, paid_pence, booked)
  select uid, p_trip_id, btrim(e ->> 'name'), (e ->> 'amount')::bigint, (e ->> 'amount')::bigint, true
  from jsonb_array_elements(coalesce(p_already_paid, '[]')) as e;
end;
$$;
revoke execute on function public.convert_fund_to_trip(uuid, uuid, uuid[], jsonb, bigint) from public, anon;
grant execute on function public.convert_fund_to_trip(uuid, uuid, uuid[], jsonb, bigint) to authenticated, service_role;
