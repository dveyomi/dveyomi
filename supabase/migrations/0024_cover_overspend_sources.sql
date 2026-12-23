-- 0024: D13 review fixes to cover_overspend (0023).
--
-- A trip's own money (a fund of kind 'trip') is not a source: it is refused as an unknown savings
-- fund (PT404). A category that isn't in this budget, or isn't the caller's, is refused as a
-- category with nothing left (PT423 "has 0 left"), not as an unknown fund. Everything else is as
-- 0023 describes: one transaction, security invoker, empty search_path, signed-in users only.

create or replace function public.cover_overspend(p_period_id uuid, p_today date, p_parts jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period public.budget_periods;
  v_part record;
  v_left bigint;
  v_balance bigint;
  v_total bigint := 0;
  v_need bigint;
  v_over record;
  v_give bigint;
begin
  if uid is null then
    raise exception 'cover_overspend: not signed in' using errcode = '42501';
  end if;
  if p_period_id is null or p_today is null or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'cover_overspend: a period and today''s date are needed' using errcode = '22023';
  end if;
  if coalesce(jsonb_typeof(p_parts), '') <> 'array' or jsonb_array_length(p_parts) not between 1 and 40 then
    raise exception 'cover_overspend: 1 to 40 parts are needed' using errcode = '22023';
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
  ) then
    raise exception 'cover_overspend: each part is one category or one fund, with 1p to £10m' using errcode = '22023';
  end if;
  if (select count(*) <> count(distinct coalesce(e.v ->> 'category_id', e.v ->> 'fund_id'))
      from jsonb_array_elements(p_parts) as e (v)) then
    raise exception 'cover_overspend: a source appears twice' using errcode = '22023';
  end if;

  -- Serialise with save_budget, renewals and fund moves, then hold the period.
  perform 1 from public.profiles where user_id = uid for update;
  select * into v_period from public.budget_periods where id = p_period_id and user_id = uid for update;
  if not found or p_today not between v_period.start_date and v_period.end_date then
    raise exception 'cover_overspend: no such current period' using errcode = 'P0002';
  end if;

  -- Each category in this budget: its amount and its spending not paid from a fund.
  create temporary table if not exists pg_temp.cover_figures (
    category_id uuid primary key, allocated bigint not null, spent bigint not null
  ) on commit drop;
  delete from pg_temp.cover_figures where true;
  insert into pg_temp.cover_figures (category_id, allocated, spent)
  select a.category_id, a.amount_pence, coalesce((
    select sum(t.amount_pence) from public.transactions t
    where t.user_id = uid and t.category_id = a.category_id and t.fund_id is null
      and t.date between v_period.start_date and v_period.end_date), 0)
  from public.allocations a
  where a.user_id = uid and a.period_id = v_period.id;

  select coalesce(sum(spent - allocated), 0) into v_need from pg_temp.cover_figures where spent > allocated;

  for v_part in
    select (e.v ->> 'category_id')::uuid as category_id, (e.v ->> 'fund_id')::uuid as fund_id,
           (e.v ->> 'amount_pence')::bigint as amount
    from jsonb_array_elements(p_parts) as e (v)
  loop
    v_total := v_total + v_part.amount;
    if v_part.category_id is not null then
      select allocated - spent into v_left from pg_temp.cover_figures where category_id = v_part.category_id;
      if not found then
        -- Not in this budget, or not the caller's: it has nothing to give.
        raise exception 'cover_overspend: the category has 0 left' using errcode = 'PT423';
      end if;
      if v_part.amount > v_left then
        raise exception 'cover_overspend: the category has % left', greatest(v_left, 0) using errcode = 'PT423';
      end if;
      update public.allocations set amount_pence = amount_pence - v_part.amount
      where user_id = uid and period_id = v_period.id and category_id = v_part.category_id;
      update pg_temp.cover_figures set allocated = allocated - v_part.amount where category_id = v_part.category_id;
    else
      perform 1 from public.funds where id = v_part.fund_id and user_id = uid and kind = 'saving' for update;
      if not found then
        raise exception 'cover_overspend: unknown savings fund' using errcode = 'PT404';
      end if;
      v_balance := private.fund_balance(uid, v_part.fund_id);
      if v_part.amount > v_balance then
        raise exception 'cover_overspend: the fund holds %', greatest(v_balance, 0) using errcode = 'PT402';
      end if;
      insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
      values (uid, v_part.fund_id, p_today, 'withdrawal', v_part.amount,
              'Moved to ' || to_char(v_period.start_date, 'FMMonth') || ' spending');
      update public.budget_periods set unassigned_carry_pence = unassigned_carry_pence + v_part.amount
      where id = v_period.id and user_id = uid;
      insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
      values (uid, v_period.id, v_part.fund_id, v_part.amount, 'from_fund');
    end if;
  end loop;

  if v_total > v_need then
    raise exception 'cover_overspend: the categories are over by %', v_need using errcode = 'PT422';
  end if;

  -- The money goes to the categories that went over, most over first.
  for v_over in
    select category_id, spent - allocated as over from pg_temp.cover_figures
    where spent > allocated order by spent - allocated desc, category_id
  loop
    exit when v_total = 0;
    v_give := least(v_total, v_over.over);
    update public.allocations set amount_pence = amount_pence + v_give
    where user_id = uid and period_id = v_period.id and category_id = v_over.category_id;
    v_total := v_total - v_give;
  end loop;
end;
$$;
revoke execute on function public.cover_overspend(uuid, date, jsonb) from public, anon;
grant execute on function public.cover_overspend(uuid, date, jsonb) to authenticated;
