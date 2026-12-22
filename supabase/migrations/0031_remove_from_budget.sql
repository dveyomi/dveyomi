-- 0031: Remove from budget, and its Undo (R138, D2o, D1r).
--
-- categories.removed_from: null while the category is in the user's budgets; otherwise the start of
-- the budget it was removed from. Removing deletes its allocation in that budget and every later
-- one; its expenses and its allocations in earlier budgets never move, so what it already spent
-- still counts (Left to spend doesn't change) and the daily figure goes up by what it held back.
--
-- remove_category_from_budget(category, period) returns the allocations it deleted, and
-- undo_remove_category_from_budget(category, those allocations) puts them back and clears
-- removed_from, in one call, so Undo restores the budget exactly. renew_period never copies a
-- removed category into a new budget. Adding a removed category to a budget again (Edit budget,
-- Move money) clears removed_from, by a trigger, so the budgets after that copy it again.
--
-- The older remove_from_budget(period, next_end, scope, category) (0005) stays for the screens
-- that use it until Task 8c moves them to this one.

alter table public.categories add column removed_from date;

-- remove_category_from_budget ---------------------------------------------------------------------
-- p_period_id: the budget the user is in (the caller's ensureCurrentPeriod). Returns
-- [{"period_id": uuid, "amount_pence": int}] for the allocations deleted (possibly none).
-- P0002: no such category or period for this user. PT409: already removed.
create function public.remove_category_from_budget(p_category_id uuid, p_period_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  current_start date;
  deleted jsonb;
begin
  if uid is null then
    raise exception 'remove_category_from_budget: not signed in' using errcode = '42501';
  end if;

  -- Lock the category: a concurrent remove or undo waits, then sees this one's result.
  perform 1 from public.categories where id = p_category_id and user_id = uid and removed_from is null for update;
  if not found then
    if exists (select 1 from public.categories where id = p_category_id and user_id = uid) then
      raise exception 'remove_category_from_budget: already removed' using errcode = 'PT409';
    end if;
    raise exception 'remove_category_from_budget: unknown category' using errcode = 'P0002';
  end if;

  select start_date into current_start from public.budget_periods where id = p_period_id and user_id = uid;
  if current_start is null then
    raise exception 'remove_category_from_budget: no such period' using errcode = 'P0002';
  end if;

  with gone as (
    delete from public.allocations a
    using public.budget_periods p
    where a.user_id = uid and a.category_id = p_category_id
      and p.id = a.period_id and p.user_id = uid and p.start_date >= current_start
    returning a.period_id, a.amount_pence
  )
  select coalesce(jsonb_agg(jsonb_build_object('period_id', period_id, 'amount_pence', amount_pence) order by period_id), '[]'::jsonb)
  into deleted
  from gone;

  update public.categories set removed_from = current_start where id = p_category_id and user_id = uid;
  return deleted;
end;
$$;

revoke execute on function public.remove_category_from_budget(uuid, uuid) from public, anon;
grant execute on function public.remove_category_from_budget(uuid, uuid) to authenticated;

-- undo_remove_category_from_budget ----------------------------------------------------------------
-- p_allocations: what remove_category_from_budget returned. Each goes back into its budget, which
-- must be the user's and start on or after removed_from (22023 otherwise, changing nothing).
-- PT409: the category isn't removed (already undone, or added back since). P0002: no such category.
create function public.undo_remove_category_from_budget(p_category_id uuid, p_allocations jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  since date;
  wanted int;
  inserted int;
begin
  if uid is null then
    raise exception 'undo_remove_category_from_budget: not signed in' using errcode = '42501';
  end if;
  if p_allocations is null or jsonb_typeof(p_allocations) <> 'array' or jsonb_array_length(p_allocations) > 100 then
    raise exception 'undo_remove_category_from_budget: allocations must be a list' using errcode = '22023';
  end if;

  select removed_from into since from public.categories where id = p_category_id and user_id = uid for update;
  if not found then
    raise exception 'undo_remove_category_from_budget: unknown category' using errcode = 'P0002';
  end if;
  if since is null then
    raise exception 'undo_remove_category_from_budget: the category is in the budget' using errcode = 'PT409';
  end if;

  wanted := jsonb_array_length(p_allocations);
  insert into public.allocations (user_id, period_id, category_id, amount_pence)
  select uid, p.id, p_category_id, (e ->> 'amount_pence')::bigint
  from jsonb_array_elements(p_allocations) as e
  join public.budget_periods p on p.id = (e ->> 'period_id')::uuid and p.user_id = uid and p.start_date >= since
  on conflict (user_id, period_id, category_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted <> wanted then
    -- A budget from before the removal, another user's, gone, or already holding the category:
    -- this isn't what the removal took away. The insert is rolled back with the exception.
    raise exception 'undo_remove_category_from_budget: % of % allocations could go back', inserted, wanted
      using errcode = '22023';
  end if;

  update public.categories set removed_from = null where id = p_category_id and user_id = uid;
end;
$$;

revoke execute on function public.undo_remove_category_from_budget(uuid, jsonb) from public, anon;
grant execute on function public.undo_remove_category_from_budget(uuid, jsonb) to authenticated;

-- A removed category given an allocation in a budget from its removal on is back in the budgets.
-- Inline (no private.* call): service_role writes allocations too (AGENTS.md, 0020).
create function private.allocations_bring_back_category()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.categories c
  set removed_from = null
  where c.id = new.category_id and c.user_id = new.user_id and c.removed_from is not null
    and exists (select 1 from public.budget_periods p
                where p.id = new.period_id and p.user_id = new.user_id and p.start_date >= c.removed_from);
  return null;
end;
$$;

create trigger allocations_bring_back_category
  after insert on public.allocations
  for each row execute function private.allocations_bring_back_category();

-- renew_period: as 0005, but a removed category isn't copied into the new budget. --------------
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
