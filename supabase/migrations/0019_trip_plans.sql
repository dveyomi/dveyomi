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
