-- Debts: money you owe, kept apart from funds (spec 2026-12-13, step 4).
--
-- Paying a debt is an ordinary expense (it counts in the budget once) that is
-- linked to the debt with transactions.debt_id. Left to pay is
-- owed_pence minus the linked expenses; nothing is stored twice.
-- A recurring payment can be linked too: each instalment it adds carries the
-- same debt_id.

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  icon text check (icon is null or icon ~ '^[a-z][a-z-]{0,29}$'),
  colour text check (colour is null or colour ~ '^[1-8]$'),
  owed_pence bigint not null check (owed_pence between 1 and 1000000000),
  pay_by date,
  monthly_pence bigint check (monthly_pence is null or monthly_pence between 1 and 1000000000),
  paid_off_at date,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index debts_user_id_lower_name_key on public.debts (user_id, lower(name));
create index debts_user_id_idx on public.debts (user_id);

alter table public.debts enable row level security;
revoke all on public.debts from anon, authenticated;
grant select, insert, update, delete on public.debts to authenticated;

create policy "debts: owner select" on public.debts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "debts: owner insert" on public.debts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "debts: owner update" on public.debts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "debts: owner delete" on public.debts for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Deleting a debt keeps its payments as plain expenses.
alter table public.transactions
  add column debt_id uuid,
  add foreign key (debt_id, user_id) references public.debts (id, user_id) on delete set null (debt_id);
alter table public.recurring_rules
  add column debt_id uuid,
  add foreign key (debt_id, user_id) references public.debts (id, user_id) on delete set null (debt_id);

create index transactions_debt_idx on public.transactions (debt_id, user_id) where debt_id is not null;
