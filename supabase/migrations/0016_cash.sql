-- Cash and local currency (spec 2026-12-11).
--
-- Cash is a pot per currency, filled by withdrawals (what you got, in the
-- local currency, and what the bank charged, in the home currency). Taking
-- cash out changes no budget figure. A cash expense is an ordinary expense
-- whose home amount is worked out here: its local amount is taken from the
-- user's withdrawals in that currency, oldest first (date, then when it was
-- recorded), each part at its own withdrawal's rate. The part that empties a
-- withdrawal takes exactly what is left of its home amount, so a used-up
-- withdrawal always adds up to what the bank charged.
--
-- Only saving an expense prices it: no other expense, withdrawal or delete
-- changes an existing cash expense's amount_pence (which may sit in a
-- reviewed budget). Withdrawals are locked once any of their cash is spent or
-- written off; only the note can change.
--
-- Error codes: PT410 a used withdrawal's amounts, date or currency can't
-- change and it can't be deleted; PT411 not enough cash (DETAIL is the cash
-- left, in hundredths); PT412 no cash left to close.

-- tables -----------------------------------------------------------------------
create table public.cash_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  local_amount bigint not null check (local_amount between 1 and 10000000000),
  home_amount bigint not null check (home_amount between 1 and 1000000000),
  written_off bigint not null default 0,
  note text check (char_length(note) <= 100),
  created_at timestamptz not null default now(),
  check (written_off between 0 and local_amount),
  unique (id, user_id)
);
create index cash_withdrawals_user_currency_idx on public.cash_withdrawals (user_id, currency, date, created_at, id);

alter table public.transactions
  add column paid_with text not null default 'card' check (paid_with in ('card', 'cash')),
  add column cash_currency text check (cash_currency ~ '^[A-Z]{3}$'),
  add column cash_amount bigint check (cash_amount between 1 and 10000000000),
  add constraint transactions_cash_amount_currency
    check ((paid_with = 'cash') = (cash_currency is not null and cash_amount is not null)),
  add constraint transactions_cash_not_fund_or_recurring
    check (paid_with = 'card' or (fund_id is null and recurring_rule_id is null));

create table public.cash_spends (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  transaction_id uuid not null,
  withdrawal_id uuid not null,
  local_amount bigint not null check (local_amount >= 1),
  home_amount bigint not null check (home_amount >= 0),
  primary key (transaction_id, withdrawal_id),
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete cascade,
  foreign key (withdrawal_id, user_id) references public.cash_withdrawals (id, user_id) on delete restrict
);
create index cash_spends_withdrawal_idx on public.cash_spends (withdrawal_id, user_id);

-- row-level security --------------------------------------------------------------
alter table public.cash_withdrawals enable row level security;
revoke all on public.cash_withdrawals from anon, authenticated;
grant select, insert, update, delete on public.cash_withdrawals to authenticated;
create policy "cash_withdrawals: owner select" on public.cash_withdrawals for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "cash_withdrawals: owner insert" on public.cash_withdrawals for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "cash_withdrawals: owner update" on public.cash_withdrawals for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "cash_withdrawals: owner delete" on public.cash_withdrawals for delete to authenticated
  using ((select auth.uid()) = user_id);

alter table public.cash_spends enable row level security;
revoke all on public.cash_spends from anon, authenticated;
grant select, insert, delete on public.cash_spends to authenticated;
create policy "cash_spends: owner select" on public.cash_spends for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "cash_spends: owner insert" on public.cash_spends for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "cash_spends: owner delete" on public.cash_spends for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.cash_withdrawals, public.cash_spends to service_role;

-- cash_left ------------------------------------------------------------------------
-- Each of the user's withdrawals with what is left of it (local and home).
create function private.cash_left(p_user_id uuid, p_currency text)
returns table (id uuid, left_local bigint, left_home bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select w.id,
         w.local_amount - w.written_off - coalesce(sum(s.local_amount), 0),
         w.home_amount - coalesce(sum(s.home_amount), 0)
  from public.cash_withdrawals w
  left join public.cash_spends s on s.withdrawal_id = w.id and s.user_id = w.user_id
  where w.user_id = p_user_id and w.currency = p_currency
  group by w.id
$$;

-- price_cash -------------------------------------------------------------------------
-- Locks the user's withdrawals in p_currency and takes p_local from them,
-- oldest first. Returns [{withdrawal_id, local, home}]. Raises PT411 (DETAIL:
-- the cash left) when there isn't enough. The caller has already given back
-- the expense's own parts.
create function private.price_cash(p_user_id uuid, p_currency text, p_local bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  w record;
  v_need bigint := p_local;
  v_take bigint;
  v_home bigint;
  v_total_left bigint := 0;
  v_parts jsonb := '[]';
begin
  perform 1 from public.cash_withdrawals
  where user_id = p_user_id and currency = p_currency
  order by id
  for update;

  for w in
    select c.id, c.left_local, c.left_home, x.local_amount, x.home_amount
    from private.cash_left(p_user_id, p_currency) c
    join public.cash_withdrawals x on x.id = c.id
    where c.left_local > 0
    order by x.date, x.created_at, x.id
  loop
    v_total_left := v_total_left + w.left_local;
    if v_need > 0 then
      v_take := least(v_need, w.left_local);
      if v_take = w.left_local then
        v_home := w.left_home;
      else
        v_home := round(v_take::numeric * w.home_amount / w.local_amount)::bigint;
      end if;
      v_parts := v_parts || jsonb_build_object('withdrawal_id', w.id, 'local', v_take, 'home', v_home);
      v_need := v_need - v_take;
    end if;
  end loop;

  if v_need > 0 then
    raise exception 'Not enough cash' using errcode = 'PT411', detail = v_total_left::text;
  end if;
  return v_parts;
end;
$$;

-- record_cash_parts --------------------------------------------------------------------
create function private.record_cash_parts(p_user_id uuid, p_transaction_id uuid, p_parts jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.cash_spends (user_id, transaction_id, withdrawal_id, local_amount, home_amount)
  select p_user_id, p_transaction_id, (e ->> 'withdrawal_id')::uuid, (e ->> 'local')::bigint, (e ->> 'home')::bigint
  from jsonb_array_elements(coalesce(p_parts, '[]')) as e
$$;

-- save_cash_withdrawal -------------------------------------------------------------------
create function public.save_cash_withdrawal(
  p_id uuid,
  p_date date,
  p_currency text,
  p_local bigint,
  p_home bigint,
  p_note text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_note text := nullif(btrim(p_note), '');
  v_id uuid;
  old public.cash_withdrawals;
begin
  if uid is null then
    raise exception 'save_cash_withdrawal: not signed in' using errcode = '42501';
  end if;
  if p_date is null or p_currency is null or p_currency !~ '^[A-Z]{3}$'
     or p_local is null or p_local not between 1 and 10000000000
     or p_home is null or p_home not between 1 and 1000000000
     or char_length(v_note) > 100 then
    raise exception 'save_cash_withdrawal: a date, a currency, a local amount and a home amount are needed'
      using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.cash_withdrawals (user_id, date, currency, local_amount, home_amount, note)
    values (uid, p_date, p_currency, p_local, p_home, v_note)
    returning id into v_id;
    return v_id;
  end if;

  select * into old from public.cash_withdrawals where id = p_id and user_id = uid for update;
  if not found then
    raise exception 'save_cash_withdrawal: no such withdrawal' using errcode = 'P0002';
  end if;
  if (old.date, old.currency, old.local_amount, old.home_amount) is distinct from (p_date, p_currency, p_local, p_home)
     and (old.written_off > 0 or exists (select 1 from public.cash_spends where withdrawal_id = p_id and user_id = uid)) then
    raise exception 'save_cash_withdrawal: some of this cash is already spent' using errcode = 'PT410';
  end if;
  update public.cash_withdrawals
  set date = p_date, currency = p_currency, local_amount = p_local, home_amount = p_home, note = v_note
  where id = p_id and user_id = uid;
  return p_id;
end;
$$;

-- delete_cash_withdrawal ------------------------------------------------------------------
create function public.delete_cash_withdrawal(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  old public.cash_withdrawals;
begin
  if uid is null then
    raise exception 'delete_cash_withdrawal: not signed in' using errcode = '42501';
  end if;
  select * into old from public.cash_withdrawals where id = p_id and user_id = uid for update;
  if not found then
    raise exception 'delete_cash_withdrawal: no such withdrawal' using errcode = 'P0002';
  end if;
  if old.written_off > 0 or exists (select 1 from public.cash_spends where withdrawal_id = p_id and user_id = uid) then
    raise exception 'delete_cash_withdrawal: some of this cash is already spent' using errcode = 'PT410';
  end if;
  delete from public.cash_withdrawals where id = p_id and user_id = uid;
end;
$$;

-- save_expense -------------------------------------------------------------------------------
-- As in 0009, plus how it was paid. p_paid_with 'cash' takes p_cash_amount
-- of p_cash_currency from the pot (see price_cash) and ignores
-- p_amount_pence; cash can't be fund-paid, repeat or take an amount scope.
-- Saving any expense first gives back its own cash parts.
drop function public.save_expense(text, bigint, date, uuid, uuid, text, text, uuid, text, text, text, text, jsonb, text);

create function public.save_expense(
  p_name text,
  p_amount_pence bigint,
  p_date date,
  p_id uuid default null,
  p_category_id uuid default null,
  p_new_category_name text default null,
  p_new_category_kind text default null,
  p_fund_id uuid default null,
  p_account_label text default null,
  p_notes text default null,
  p_repeat text default null,
  p_amount_scope text default null,
  p_price_updates jsonb default '[]',
  p_trip text default null,
  p_paid_with text default 'card',
  p_cash_currency text default null,
  p_cash_amount bigint default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_name text := btrim(p_name);
  v_category_id uuid := p_category_id;
  v_rule_id uuid;
  v_id uuid;
  v_updated int;
  -- p_trip: null keeps (update) or leaves automatic (insert); 'auto'; 'none'; or a trip id.
  v_set_trip boolean := p_trip is not null;
  v_trip_override boolean := p_trip is not null and p_trip <> 'auto';
  v_trip_id uuid;
  v_cash boolean := p_paid_with = 'cash';
  v_amount bigint := p_amount_pence;
  v_cash_parts jsonb;
begin
  if uid is null then
    raise exception 'save_expense: not signed in' using errcode = '42501';
  end if;

  if p_paid_with is null or p_paid_with not in ('card', 'cash')
     or (v_cash and (p_cash_currency is null or p_cash_currency !~ '^[A-Z]{3}$'
                     or p_cash_amount is null or p_cash_amount not between 1 and 10000000000
                     or p_fund_id is not null or p_repeat is not null or p_amount_scope is not null))
     or (not v_cash and (p_cash_currency is not null or p_cash_amount is not null)) then
    raise exception 'save_expense: cash needs a currency and an amount, and no fund, repeat or amount scope'
      using errcode = '22023';
  end if;
  if v_cash then
    -- The cash is priced here; the amount sent is ignored.
    v_amount := 1;
  end if;

  if coalesce(char_length(v_name), 0) not between 1 and 100
     or v_amount is null or v_amount not between 1 and 1000000000
     or p_date is null
     or char_length(p_account_label) > 50
     or char_length(p_notes) > 500 then
    raise exception 'save_expense: a name (1-100), an amount of 1p to £10m and a date are needed' using errcode = '22023';
  end if;
  if (p_category_id is null) = (p_new_category_name is null) then
    raise exception 'save_expense: choose a category or name a new one' using errcode = '22023';
  end if;
  if p_new_category_name is not null and (
       char_length(btrim(p_new_category_name)) not between 1 and 50
       or p_new_category_kind is null or p_new_category_kind not in ('need', 'want')) then
    raise exception 'save_expense: a new category needs a name (1-50) and need or want' using errcode = '22023';
  end if;
  if p_repeat is not null and (
       p_repeat not in ('weekly', 'fortnightly', 'monthly', 'quarterly', 'annually') or p_id is not null) then
    raise exception 'save_expense: repeat is weekly, fortnightly, monthly, quarterly or annually, on a new expense'
      using errcode = '22023';
  end if;
  if (p_amount_scope is not null and (p_amount_scope not in ('this', 'this_and_future') or p_id is null))
     or coalesce(jsonb_typeof(p_price_updates), '') <> 'array' or jsonb_array_length(p_price_updates) > 1000
     or (jsonb_array_length(p_price_updates) > 0 and p_amount_scope is distinct from 'this_and_future')
     or exists (select 1 from jsonb_array_elements(p_price_updates) as e (value)
                where jsonb_typeof(e.value) <> 'object'
                   or jsonb_typeof(e.value -> 'id') <> 'string'
                   or not private.is_whole_pence(e.value -> 'amount_pence', 1)) then
    raise exception 'save_expense: an amount scope of this or this_and_future, on an existing expense' using errcode = '22023';
  end if;

  if p_trip is not null and p_trip not in ('auto', 'none')
     and p_trip !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'save_expense: a trip is auto, none or a trip id' using errcode = '22023';
  end if;
  if v_trip_override and p_trip <> 'none' then
    v_trip_id := p_trip::uuid;
  end if;

  if p_amount_scope = 'this_and_future' then
    select recurring_rule_id into v_rule_id from public.transactions where id = p_id and user_id = uid;
    if not found then
      raise exception 'save_expense: no such expense' using errcode = 'P0002';
    end if;
    if v_rule_id is null then
      raise exception 'save_expense: this expense is not a recurring payment' using errcode = 'PT409';
    end if;
    -- Hold the rule while its price and payments change.
    perform 1 from public.recurring_rules where id = v_rule_id and user_id = uid for update;
  end if;

  if p_id is not null then
    -- Its own cash goes back to its withdrawals first (card or cash alike).
    -- A recurring payment can't become cash.
    if v_cash and exists (select 1 from public.transactions
                          where id = p_id and user_id = uid and recurring_rule_id is not null) then
      raise exception 'save_expense: a recurring payment is paid by card' using errcode = '22023';
    end if;
    delete from public.cash_spends where transaction_id = p_id and user_id = uid;
  end if;
  if v_cash then
    v_cash_parts := private.price_cash(uid, p_cash_currency, p_cash_amount);
    select sum((e ->> 'home')::bigint) into v_amount from jsonb_array_elements(v_cash_parts) as e;
    v_amount := greatest(v_amount, 1);
  end if;

  if p_new_category_name is not null then
    insert into public.categories (user_id, name, kind)
    values (uid, btrim(p_new_category_name), p_new_category_kind)
    returning id into v_category_id;
  end if;

  if p_id is not null then
    update public.transactions
    set name = v_name, amount_pence = v_amount, date = p_date, category_id = v_category_id,
        paid_with = p_paid_with, cash_currency = p_cash_currency, cash_amount = p_cash_amount,
        fund_id = p_fund_id, account_label = p_account_label, notes = p_notes, unchecked = false,
        trip_override = case when v_set_trip then v_trip_override else trip_override end,
        trip_id = case when v_set_trip then v_trip_id else trip_id end
    where id = p_id and user_id = uid
    returning id into v_id;
    if v_id is null then
      raise exception 'save_expense: no such expense' using errcode = 'P0002';
    end if;
    perform private.record_cash_parts(uid, v_id, v_cash_parts);

    if p_amount_scope = 'this_and_future' then
      insert into public.recurring_prices (user_id, rule_id, effective_from, amount_pence)
      values (uid, v_rule_id, p_date, p_amount_pence)
      on conflict (user_id, rule_id, effective_from) do update set amount_pence = excluded.amount_pence;

      update public.transactions t
      set amount_pence = u.amount_pence
      from jsonb_to_recordset(p_price_updates) as u (id uuid, amount_pence bigint)
      where t.id = u.id and t.user_id = uid and t.recurring_rule_id = v_rule_id
        and t.date > p_date and t.id <> p_id and t.unchecked;
      get diagnostics v_updated = row_count;
      if v_updated <> jsonb_array_length(p_price_updates) then
        raise exception 'save_expense: a later payment changed meanwhile' using errcode = 'PT409';
      end if;
    end if;
    return v_id;
  end if;

  if p_repeat is not null then
    insert into public.recurring_rules (user_id, name, category_id, fund_id, frequency, anchor_date, generated_through)
    values (uid, left(v_name, 50), v_category_id, p_fund_id, p_repeat, p_date, p_date)
    returning id into v_rule_id;
    insert into public.recurring_prices (user_id, rule_id, effective_from, amount_pence)
    values (uid, v_rule_id, p_date, p_amount_pence);
  end if;

  insert into public.transactions
    (user_id, name, amount_pence, date, category_id, fund_id, account_label, notes, recurring_rule_id, unchecked,
     trip_override, trip_id, paid_with, cash_currency, cash_amount)
  values (uid, v_name, v_amount, p_date, v_category_id, p_fund_id, p_account_label, p_notes, v_rule_id, false,
          v_trip_override, v_trip_id, p_paid_with, p_cash_currency, p_cash_amount)
  returning id into v_id;
  perform private.record_cash_parts(uid, v_id, v_cash_parts);
  return v_id;
end;
$$;


revoke execute on function public.save_expense(text, bigint, date, uuid, uuid, text, text, uuid, text, text, text, text, jsonb, text, text, text, bigint)
  from public, anon;
grant execute on function public.save_expense(text, bigint, date, uuid, uuid, text, text, uuid, text, text, text, text, jsonb, text, text, text, bigint)
  to authenticated, service_role;

-- close_cash ----------------------------------------------------------------------------------
-- Everything left in a currency's pot, in one go:
--   'spent'     one cash expense named p_name in p_category_id, dated p_today;
--   'exchanged' the leftover is written off its withdrawals; if it cost more
--               than p_home_received, the difference is one card expense
--               named p_name in p_category_id, dated p_today. A gain records
--               nothing (only spending is tracked).
-- Raises PT412 when nothing is left.
create function public.close_cash(
  p_currency text,
  p_how text,
  p_category_id uuid,
  p_home_received bigint,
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
  v_left_local bigint;
  v_left_home bigint;
  v_loss bigint;
begin
  if uid is null then
    raise exception 'close_cash: not signed in' using errcode = '42501';
  end if;
  if p_currency is null or p_currency !~ '^[A-Z]{3}$' or p_how is null or p_how not in ('spent', 'exchanged')
     or p_today is null or p_today not between current_date - 1 and current_date + 1
     or (p_how = 'spent' and p_category_id is null)
     or (p_how = 'exchanged' and (p_home_received is null or p_home_received not between 0 and 1000000000)) then
    raise exception 'close_cash: a currency, spent or exchanged, and a category or the amount received are needed'
      using errcode = '22023';
  end if;

  perform 1 from public.cash_withdrawals where user_id = uid and currency = p_currency order by id for update;
  select coalesce(sum(left_local), 0), coalesce(sum(left_home), 0) into v_left_local, v_left_home
  from private.cash_left(uid, p_currency) where left_local > 0;
  if v_left_local = 0 then
    raise exception 'close_cash: no cash left' using errcode = 'PT412';
  end if;

  if p_how = 'spent' then
    perform public.save_expense(p_name, 1, p_today, null, p_category_id,
                                p_paid_with => 'cash', p_cash_currency => p_currency, p_cash_amount => v_left_local);
    return;
  end if;

  v_loss := v_left_home - p_home_received;
  if v_loss > 0 and p_category_id is null then
    raise exception 'close_cash: a loss needs a category' using errcode = '22023';
  end if;
  update public.cash_withdrawals w
  set written_off = w.written_off + c.left_local
  from private.cash_left(uid, p_currency) c
  where w.id = c.id and w.user_id = uid and c.left_local > 0;
  if v_loss > 0 then
    perform public.save_expense(p_name, v_loss, p_today, null, p_category_id);
  end if;
end;
$$;

revoke execute on function public.save_cash_withdrawal(uuid, date, text, bigint, bigint, text) from public, anon;
grant execute on function public.save_cash_withdrawal(uuid, date, text, bigint, bigint, text) to authenticated, service_role;
revoke execute on function public.delete_cash_withdrawal(uuid) from public, anon;
grant execute on function public.delete_cash_withdrawal(uuid) to authenticated, service_role;
revoke execute on function public.close_cash(text, text, uuid, bigint, date, text) from public, anon;
grant execute on function public.close_cash(text, text, uuid, bigint, date, text) to authenticated, service_role;
revoke execute on function private.cash_left(uuid, text) from public, anon;
grant execute on function private.cash_left(uuid, text) to authenticated, service_role;
revoke execute on function private.price_cash(uuid, text, bigint) from public, anon;
grant execute on function private.price_cash(uuid, text, bigint) to authenticated, service_role;
revoke execute on function private.record_cash_parts(uuid, uuid, jsonb) from public, anon;
grant execute on function private.record_cash_parts(uuid, uuid, jsonb) to authenticated, service_role;
