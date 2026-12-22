-- Task 10b: delete an expense with no "Are you sure?", then Undo (B1d, R131).
--
-- Security invoker (RLS applies to every statement), empty search_path, signed-in users only, the
-- caller's rows only. Not called by a trigger.
-- Errors: 42501 not signed in; 22023 malformed input; P0002 the expense is not the caller's (or is gone);
-- PT409 Undo can't put it back (it is back already, its cash was spent since, or its category, fund,
-- trip, debt or recurring payment has gone).

-- delete_expense ----------------------------------------------------------------
-- Deletes the caller's expense and returns what Undo needs to put it back exactly:
-- {"transaction": the row, "cash_spends": [its cash parts], "trip_cost_ids": [the paid trip costs it was
-- linked to (R134), which the delete unlinks]}.
create function public.delete_expense(p_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_snapshot jsonb;
begin
  if uid is null then
    raise exception 'delete_expense: not signed in' using errcode = '42501';
  end if;
  select jsonb_build_object(
           'transaction', to_jsonb(t),
           'cash_spends', coalesce((select jsonb_agg(to_jsonb(s) order by s.withdrawal_id)
                                    from public.cash_spends s where s.transaction_id = t.id and s.user_id = uid), '[]'),
           'trip_cost_ids', coalesce((select jsonb_agg(c.id order by c.id)
                                      from public.trip_costs c where c.transaction_id = t.id and c.user_id = uid), '[]'))
  into v_snapshot
  from public.transactions t
  where t.id = p_id and t.user_id = uid
  for update;
  if v_snapshot is null then
    raise exception 'delete_expense: no such expense' using errcode = 'P0002';
  end if;
  delete from public.transactions where id = p_id and user_id = uid;
  return v_snapshot;
end;
$$;

revoke execute on function public.delete_expense(uuid) from public, anon;
grant execute on function public.delete_expense(uuid) to authenticated;

-- undo_delete_expense ----------------------------------------------------------
-- Puts back what delete_expense returned: the expense with its id and every field (as the caller's own),
-- its cash parts from the same withdrawals, and its links to trip costs still unpaid by another expense.
-- Refuses (PT409), changing nothing, when the expense is back already, a withdrawal no longer has the
-- cash, or anything it points at has gone. Returns the expense's id.
create function public.undo_delete_expense(p_snapshot jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_txn public.transactions%rowtype;
  v_spend record;
begin
  if uid is null then
    raise exception 'undo_delete_expense: not signed in' using errcode = '42501';
  end if;
  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
     or jsonb_typeof(p_snapshot -> 'transaction') <> 'object'
     or jsonb_typeof(p_snapshot -> 'cash_spends') <> 'array'
     or jsonb_typeof(p_snapshot -> 'trip_cost_ids') <> 'array'
     or jsonb_array_length(p_snapshot -> 'cash_spends') > 100
     or jsonb_array_length(p_snapshot -> 'trip_cost_ids') > 100 then
    raise exception 'undo_delete_expense: not a deleted expense' using errcode = '22023';
  end if;

  v_txn := jsonb_populate_record(null::public.transactions, p_snapshot -> 'transaction');
  v_txn.user_id := uid;
  if v_txn.id is null then
    raise exception 'undo_delete_expense: not a deleted expense' using errcode = '22023';
  end if;
  if exists (select 1 from public.transactions where id = v_txn.id) then
    raise exception 'undo_delete_expense: it is back already' using errcode = 'PT409';
  end if;

  begin
    insert into public.transactions select v_txn.*;
  exception when foreign_key_violation or unique_violation or check_violation then
    raise exception 'undo_delete_expense: something it belongs to has gone' using errcode = 'PT409';
  end;

  for v_spend in
    select (e ->> 'withdrawal_id')::uuid as withdrawal_id, (e ->> 'local_amount')::bigint as local_amount,
           (e ->> 'home_amount')::bigint as home_amount
    from jsonb_array_elements(p_snapshot -> 'cash_spends') as e
  loop
    perform 1 from public.cash_withdrawals where id = v_spend.withdrawal_id and user_id = uid for update;
    if not found or v_spend.local_amount is null or v_spend.local_amount < 1 or coalesce(v_spend.home_amount, -1) < 0
       or v_spend.local_amount > (select w.local_amount - w.written_off - coalesce(sum(s.local_amount), 0)
                                  from public.cash_withdrawals w
                                  left join public.cash_spends s on s.withdrawal_id = w.id and s.user_id = w.user_id
                                  where w.id = v_spend.withdrawal_id and w.user_id = uid
                                  group by w.id) then
      raise exception 'undo_delete_expense: its cash has been spent since' using errcode = 'PT409';
    end if;
    insert into public.cash_spends (user_id, transaction_id, withdrawal_id, local_amount, home_amount)
    values (uid, v_txn.id, v_spend.withdrawal_id, v_spend.local_amount, v_spend.home_amount);
  end loop;

  update public.trip_costs
  set transaction_id = v_txn.id
  where user_id = uid and transaction_id is null
    and id in (select (e #>> '{}')::uuid from jsonb_array_elements(p_snapshot -> 'trip_cost_ids') as e);
  return v_txn.id;
end;
$$;

revoke execute on function public.undo_delete_expense(jsonb) from public, anon;
grant execute on function public.undo_delete_expense(jsonb) to authenticated;
