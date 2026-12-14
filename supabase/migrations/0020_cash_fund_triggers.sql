-- The cash triggers from 0019 called private.sync_cash_fund() by name. That needs USAGE on the
-- private schema, which signed-in users have but the server's own account (service_role) does
-- not, so a cash record written with the service role failed ("permission denied for schema
-- private"). A trigger function itself runs without that check, so each trigger now does the
-- update directly, and the helper goes. Behaviour is unchanged: a cash expense is paid from the
-- fund of the withdrawal that covers most of it.

create or replace function private.cash_spends_sync_fund()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_txn uuid := case when tg_op = 'DELETE' then old.transaction_id else new.transaction_id end;
begin
  -- Supabase Auth deleting an account: everything of the user's goes by cascade.
  if current_user = 'supabase_auth_admin' then
    return null;
  end if;
  update public.transactions t
  set fund_id = (
    select w.fund_id
    from public.cash_spends s
    join public.cash_withdrawals w on w.id = s.withdrawal_id and w.user_id = s.user_id
    where s.transaction_id = t.id and s.user_id = t.user_id
    order by s.home_amount desc, s.withdrawal_id
    limit 1
  )
  where t.id = v_txn and t.paid_with = 'cash';
  return null;
end;
$$;

create or replace function private.cash_withdrawals_sync_fund()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user = 'supabase_auth_admin' then
    return null;
  end if;
  update public.transactions t
  set fund_id = (
    select w.fund_id
    from public.cash_spends s
    join public.cash_withdrawals w on w.id = s.withdrawal_id and w.user_id = s.user_id
    where s.transaction_id = t.id and s.user_id = t.user_id
    order by s.home_amount desc, s.withdrawal_id
    limit 1
  )
  where t.paid_with = 'cash'
    and t.id in (select s.transaction_id from public.cash_spends s where s.withdrawal_id = new.id and s.user_id = new.user_id);
  return null;
end;
$$;

drop function private.sync_cash_fund(uuid);
