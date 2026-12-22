-- 0032: a booked trip cost and its expense are one thing (R134, FX3).
--
-- trip_costs.transaction_id: the expense the cost was paid with. Composite with user_id, so a cost
-- can only point at its owner's expense; deleting the expense unlinks the cost (it stays booked at
-- its price). One expense pays at most one cost (unique per user). The app counts a linked cost
-- once: in the trip's known costs at its expense's amount, and not again in the trip's spending.
--
-- mark_trip_cost_paid marks a cost paid in one step, either adding the expense (named after the
-- cost, paid from the trip's money when the trip has one, and in the trip whatever its date) or
-- linking one already logged (left as it was). Returns the expense's id.

alter table public.trip_costs
  add column transaction_id uuid,
  add constraint trip_costs_transaction_id_user_id_key unique (transaction_id, user_id),
  add constraint trip_costs_transaction_id_user_id_fkey foreign key (transaction_id, user_id)
    references public.transactions (id, user_id) on delete set null (transaction_id);

-- p_transaction_id: link this expense; otherwise add one of p_amount_pence on p_date in
-- p_category_id. P0002: no such cost, expense or category for this user. PT409: the cost is
-- already paid with an expense, or the expense already pays another cost. 22023: neither or both.
create function public.mark_trip_cost_paid(
  p_cost_id uuid,
  p_transaction_id uuid default null,
  p_amount_pence bigint default null,
  p_date date default null,
  p_category_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  cost public.trip_costs;
  trip_fund uuid;
  txn_id uuid := p_transaction_id;
  paid bigint;
begin
  if uid is null then
    raise exception 'mark_trip_cost_paid: not signed in' using errcode = '42501';
  end if;
  if (p_transaction_id is not null and (p_amount_pence is not null or p_date is not null or p_category_id is not null))
     or (p_transaction_id is null and (p_amount_pence is null or p_date is null or p_category_id is null)) then
    raise exception 'mark_trip_cost_paid: link an expense, or give its amount, date and category' using errcode = '22023';
  end if;

  select * into cost from public.trip_costs where id = p_cost_id and user_id = uid for update;
  if not found then
    raise exception 'mark_trip_cost_paid: no such cost' using errcode = 'P0002';
  end if;
  if cost.transaction_id is not null then
    raise exception 'mark_trip_cost_paid: the cost is already paid' using errcode = 'PT409';
  end if;

  if txn_id is null then
    if not exists (select 1 from public.categories where id = p_category_id and user_id = uid) then
      raise exception 'mark_trip_cost_paid: no such category' using errcode = 'P0002';
    end if;
    select fund_id into trip_fund from public.trips where id = cost.trip_id and user_id = uid;
    insert into public.transactions (user_id, name, amount_pence, date, category_id, fund_id, trip_id, trip_override)
    values (uid, cost.name, p_amount_pence, p_date, p_category_id, trip_fund, cost.trip_id, true)
    returning id into txn_id;
    paid := p_amount_pence;
  else
    select amount_pence into paid from public.transactions where id = txn_id and user_id = uid;
    if paid is null then
      raise exception 'mark_trip_cost_paid: no such expense' using errcode = 'P0002';
    end if;
  end if;

  begin
    update public.trip_costs
    set transaction_id = txn_id, paid_pence = paid, booked = true
    where id = cost.id and user_id = uid;
  exception when unique_violation then
    raise exception 'mark_trip_cost_paid: the expense already pays another cost' using errcode = 'PT409';
  end;
  return txn_id;
end;
$$;

revoke execute on function public.mark_trip_cost_paid(uuid, uuid, bigint, date, uuid) from public, anon;
grant execute on function public.mark_trip_cost_paid(uuid, uuid, bigint, date, uuid) to authenticated;
