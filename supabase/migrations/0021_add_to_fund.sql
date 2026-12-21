-- Adding money to a fund says where the money came from.
--
-- Before this, "Add money" only changed the fund, so money moved into a fund
-- from this month's pay still counted as spending money and Left to spend was
-- too high. add_to_fund records the contribution and, when the money came from
-- this month's spending money, takes it out of that period's unassigned carry
-- in the same transaction, with a to_fund adjustment the Budget tab lists. It
-- mirrors withdraw_from_fund (0011), whose "spending" choice adds to the carry.
--
-- record_leftover's formula (income − savings + carry − spending) needs no
-- change: the carry already holds the adjustment.
--
-- Error codes: 22023 bad input; PT404 unknown fund or period.

alter table public.carry_adjustments
  drop constraint carry_adjustments_reason_check,
  add constraint carry_adjustments_reason_check
    check (reason in ('late_change', 'from_fund', 'overspend', 'to_fund')),
  add constraint carry_adjustments_to_fund_check
    check (reason <> 'to_fund' or (source_period_id is null and amount_pence < 0));

create function public.add_to_fund(
  p_fund_id uuid,
  p_date date,
  p_amount_pence bigint,
  p_note text default null,
  p_from_period_id uuid default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period public.budget_periods;
  v_prefix text;
begin
  if uid is null then
    raise exception 'add_to_fund: not signed in' using errcode = '42501';
  end if;
  if p_date is null or p_amount_pence is null or p_amount_pence not between 1 and 1000000000
     or char_length(p_note) > 200 then
    raise exception 'add_to_fund: a date, an amount of 1p to £10m and a note of up to 200 are needed'
      using errcode = '22023';
  end if;

  -- Serialise with record_leftover and the other carry writers.
  perform 1 from public.profiles where user_id = uid for update;
  perform 1 from public.funds where id = p_fund_id and user_id = uid for update;
  if not found then
    raise exception 'add_to_fund: unknown fund' using errcode = 'PT404';
  end if;

  if p_from_period_id is not null then
    select * into v_period from public.budget_periods where id = p_from_period_id and user_id = uid for update;
    if not found then
      raise exception 'add_to_fund: unknown period' using errcode = 'PT404';
    end if;
    v_prefix := 'From ' || to_char(v_period.start_date, 'FMMonth') || ' spending';
  end if;

  insert into public.fund_movements (user_id, fund_id, date, kind, amount_pence, note)
  values (uid, p_fund_id, p_date, 'contribution', p_amount_pence, private.movement_note(v_prefix, p_note));

  if p_from_period_id is not null then
    update public.budget_periods
    set unassigned_carry_pence = unassigned_carry_pence - p_amount_pence
    where id = v_period.id and user_id = uid;
    insert into public.carry_adjustments (user_id, period_id, fund_id, amount_pence, reason)
    values (uid, v_period.id, p_fund_id, -p_amount_pence, 'to_fund');
  end if;
end;
$$;

revoke execute on function public.add_to_fund(uuid, date, bigint, text, uuid) from public, anon;
grant execute on function public.add_to_fund(uuid, date, bigint, text, uuid) to authenticated;
