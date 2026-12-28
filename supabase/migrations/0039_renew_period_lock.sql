-- Task 10b fix round 1: two renewals for one user take turns (renew_period, as 0031 left it).
--
-- ensureCurrentPeriod can run twice at once (two tabs, or a page and its prefetch). Both calls reach
-- renew_period and insert the same new budget. The ON CONFLICT pre-check usually makes the second wait
-- for the first, but when both insert before either checks, each finds the other's row in
-- budget_periods_no_overlap (0011, an exclusion constraint, not the arbiter) and waits on the other's
-- transaction: "deadlock detected" (seen once in CI, ensurePeriod.db.test.ts). The fix takes the
-- profile's row lock first, as every other function that writes budgets does, so the second call
-- waits before it inserts and then returns the budget the first made.
--
-- Same signature, result, errors and grants as 0031; only the lock is new. Security invoker, empty
-- search_path, signed-in users only, the caller's rows only. Not called by a trigger.

create or replace function public.renew_period(p_start date, p_end date)
returns public.budget_periods
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  source public.budget_periods;
  created public.budget_periods;
begin
  if uid is null then
    raise exception 'renew_period: not signed in' using errcode = '42501';
  end if;

  -- One renewal per user at a time, as every other budget write (0004, 0005, 0008, 0025): taken before
  -- anything is read or inserted, so a second call waits here and then finds the budget made.
  perform 1 from public.profiles where user_id = uid for update;

  select * into source
  from public.budget_periods
  where user_id = uid and start_date < p_start
  order by start_date desc
  limit 1;

  if not found then
    return null;
  end if;

  if p_start <= source.end_date or p_end < p_start then
    raise exception 'renew_period: % to % overlaps the period ending %', p_start, p_end, source.end_date
      using errcode = '22023';
  end if;

  if exists (select 1 from public.budget_periods
             where user_id = uid and start_date > p_start and start_date <= p_end) then
    raise exception 'renew_period: % to % overlaps a later period', p_start, p_end using errcode = '22023';
  end if;

  insert into public.budget_periods (user_id, start_date, end_date, income_pence, savings_pence)
  values (uid, p_start, p_end, source.income_pence, source.savings_pence)
  on conflict (user_id, start_date) do nothing
  returning * into created;

  if created.id is null then
    -- Already renewed (possibly by a concurrent call that has now committed).
    select * into created from public.budget_periods where user_id = uid and start_date = p_start;
    return created;
  end if;

  insert into public.allocations (user_id, period_id, category_id, amount_pence)
  select uid, created.id, a.category_id, a.amount_pence
  from public.allocations a
  join public.categories c on c.id = a.category_id and c.user_id = a.user_id
  where a.user_id = uid and a.period_id = source.id and c.removed_from is null;

  if created.savings_pence > 0 then
    insert into public.savings_prompts (user_id, period_id, status)
    values (uid, created.id, 'waiting');
  end if;

  return created;
end;
$$;
