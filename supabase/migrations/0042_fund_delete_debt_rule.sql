-- Task 12, fix round 1: two writes that took two calls now take one.
--
--   delete_fund(uuid)          F2's Delete fund. It locks the fund, then deletes it only if it holds nothing.
--                              Before, the app read the balance and then deleted in a second call, so money
--                              added in another tab in between went with the fund (movements cascade).
--                              Refuses PT404 for an unknown fund or a trip's pot, PT422 while it holds money
--                              and 23503 when an expense was paid from it (that row needs it).
--   set_debt_rule(uuid, uuid)  G5's Recurring payment. It links one rule to the debt and unlinks the rest in
--                              one statement (null unlinks them all). Before, a link that failed after the
--                              unlink left the debt with none. Refuses PT404 for an unknown debt or rule.
--
-- Both security invoker with an empty search_path (the owner's RLS applies), callable only by signed-in users.

create function public.delete_fund(p_fund_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'delete_fund: not signed in' using errcode = '42501';
  end if;
  -- The row lock waits for any movement being added to this fund (its foreign key takes a key-share lock),
  -- so the balance below includes it.
  perform 1 from public.funds where id = p_fund_id and user_id = uid and kind <> 'trip' for update;
  if not found then
    raise exception 'delete_fund: unknown fund' using errcode = 'PT404';
  end if;
  if private.fund_balance(uid, p_fund_id) <> 0 then
    raise exception 'delete_fund: the fund still holds money' using errcode = 'PT422';
  end if;
  delete from public.funds where id = p_fund_id and user_id = uid;
end;
$$;

revoke execute on function public.delete_fund(uuid) from public, anon;
grant execute on function public.delete_fund(uuid) to authenticated;

create function public.set_debt_rule(p_debt_id uuid, p_rule_id uuid default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'set_debt_rule: not signed in' using errcode = '42501';
  end if;
  perform 1 from public.debts where id = p_debt_id and user_id = uid;
  if not found then
    raise exception 'set_debt_rule: unknown debt' using errcode = 'PT404';
  end if;
  if p_rule_id is not null then
    perform 1 from public.recurring_rules where id = p_rule_id and user_id = uid;
    if not found then
      raise exception 'set_debt_rule: unknown recurring payment' using errcode = 'PT404';
    end if;
  end if;
  update public.recurring_rules
  set debt_id = case when id = p_rule_id then p_debt_id else null end
  where user_id = uid and (debt_id = p_debt_id or id = p_rule_id);
end;
$$;

revoke execute on function public.set_debt_rule(uuid, uuid) from public, anon;
grant execute on function public.set_debt_rule(uuid, uuid) to authenticated;
