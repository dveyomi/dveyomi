-- 0044 · Setup's first budget (Task 7). Local only until release.
--
-- complete_onboarding (0033) changes in two ways:
--   * A3 picks categories without amounts ("You'll set how much each one gets next"), so a category
--     may come with amount 0: it is created with no allocation, and its money stays free to spend
--     until the budget gives it some.
--   * R120 · A late first budget is short: set up between paydays, the first budget starts today
--     (a day either way, for the caller's time zone) and ends the day before the next payday, with
--     no payday inside it. A start on a payday is checked as before.
--   * Setup's answers about money and pay come in the same call: p_currency (A2's home currency) and
--     p_pay_schedule with p_pay_anchor (how you're paid). They are written under the profile lock,
--     after every check, so a refused call (a second setup from a stale tab, say) changes nothing.
--     Left null they keep what the profile has (the 0033 callers). The dates are checked against the
--     settings being saved, not the old ones.
-- Everything else (who may call it, one budget per user, the funds and the savings split) is 0033's.
--
-- Edited in place while local only (Task 7 fix round): a database that already ran the first
-- version needs `npx supabase db reset` (or this file run again by hand) to get the new signature.

drop function if exists public.complete_onboarding(int, date, date, bigint, bigint, jsonb, jsonb);

create or replace function public.complete_onboarding(
  p_start_day int,
  p_start date,
  p_end date,
  p_income_pence bigint,
  p_savings_pence bigint,
  p_categories jsonb,
  p_funds jsonb,
  p_currency text default null,
  p_pay_schedule text default null,
  p_pay_anchor date default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period_id uuid;
  v_split jsonb;
  v_schedule text;
  v_anchor date;
  v_rule text;
  v_region text;
  v_is_payday boolean;
  v_overrides jsonb;
begin
  if uid is null then
    raise exception 'complete_onboarding: not signed in' using errcode = '42501';
  end if;

  -- Serialise this user's onboarding calls, reading the pay settings the dates must follow: the
  -- profile's, with the schedule, anchor and currency being saved in their place when given.
  select coalesce(p_pay_schedule, p.pay_schedule),
         case when p_pay_schedule is null then p.pay_anchor else p_pay_anchor end,
         p.nonworking_rule,
         case when coalesce(p_currency, p.currency) = 'GBP' then p.holiday_region end
  into v_schedule, v_anchor, v_rule, v_region
  from public.profiles p where p.user_id = uid for update;
  if not found then
    raise exception 'complete_onboarding: no profile' using errcode = '42501';
  end if;

  if exists (select 1 from public.budget_periods where user_id = uid) then
    raise exception 'complete_onboarding: already has a budget' using errcode = 'PT409';
  end if;

  if coalesce(jsonb_typeof(p_categories), '') <> 'array' or coalesce(jsonb_typeof(p_funds), '') <> 'array'
     or jsonb_array_length(p_categories) not between 1 and 50 or jsonb_array_length(p_funds) > 20 then
    raise exception 'complete_onboarding: 1 to 50 categories and at most 20 funds, as arrays'
      using errcode = '22023';
  end if;

  if exists (select 1 from jsonb_to_recordset(p_categories) as c (amount_pence bigint)
             where c.amount_pence is null or c.amount_pence < 0)
     or exists (select 1 from jsonb_to_recordset(p_funds) as f (amount_pence bigint, already_saved_pence bigint)
                where f.amount_pence is null or f.amount_pence < 0
                   or f.already_saved_pence is null or f.already_saved_pence < 0) then
    raise exception 'complete_onboarding: category and fund amounts must be zero or more'
      using errcode = '22023';
  end if;

  if p_start_day is null or p_start_day not between 1 and 31 or p_start is null or p_end is null or p_end < p_start then
    raise exception 'complete_onboarding: % to % is not a period for start day %', p_start, p_end, p_start_day
      using errcode = '22023';
  end if;

  -- The period starts on a payday the pay settings give (private.is_payday, R122), or, set up between
  -- paydays (R120), today (a day either way, for time zones) and runs to the day before the next
  -- payday, with none inside it.
  v_overrides := (select coalesce(jsonb_object_agg(o.month::text, o.day), '{}'::jsonb) from public.payday_overrides o where o.user_id = uid);
  v_is_payday := private.is_payday(p_start, v_schedule, p_start_day, v_anchor, v_rule, v_region, v_overrides)
    or (p_start between current_date - 1 and current_date + 1
        and private.is_payday(p_end + 1, v_schedule, p_start_day, v_anchor, v_rule, v_region, v_overrides)
        and not exists (
          select 1 from generate_series(p_start + 1, p_end, interval '1 day') as d
          where private.is_payday(d::date, v_schedule, p_start_day, v_anchor, v_rule, v_region, v_overrides)));

  if not v_is_payday then
    raise exception 'complete_onboarding: % to % is not a period for start day %', p_start, p_end, p_start_day
      using errcode = '22023';
  end if;

  if p_savings_pence is distinct from coalesce(
       (select sum(f.amount_pence) from jsonb_to_recordset(p_funds) as f (amount_pence bigint)), 0) then
    raise exception 'complete_onboarding: fund amounts must add up to the savings' using errcode = '22023';
  end if;

  -- Funds have no unique name in the schema; the split below matches them by name.
  if (select count(*) <> count(distinct lower(btrim(f.name)))
      from jsonb_to_recordset(p_funds) as f (name text)) then
    raise exception 'complete_onboarding: fund names must be unique' using errcode = '22023';
  end if;

  -- Only now, with every check passed, the profile takes setup's answers (its checks refuse a
  -- currency outside the six, or an anchor that doesn't go with the schedule).
  update public.profiles
  set budget_start_day = p_start_day,
      currency = coalesce(p_currency, currency),
      pay_schedule = coalesce(p_pay_schedule, pay_schedule),
      pay_anchor = case when p_pay_schedule is null then pay_anchor else p_pay_anchor end
  where user_id = uid;

  insert into public.budget_periods (user_id, start_date, end_date, income_pence, savings_pence)
  values (uid, p_start, p_end, p_income_pence, p_savings_pence)
  returning id into v_period_id;

  with input as (
    select c.name, c.kind, c.amount_pence
    from jsonb_to_recordset(p_categories) as c (name text, kind text, amount_pence bigint)
  ),
  created as (
    insert into public.categories (user_id, name, kind)
    select uid, name, kind from input
    returning id, name
  )
  -- A category picked without an amount (A3) has no allocation yet.
  insert into public.allocations (user_id, period_id, category_id, amount_pence)
  select uid, v_period_id, created.id, input.amount_pence
  from created join input using (name)
  where input.amount_pence > 0;

  with input as (
    select f.name, f.amount_pence, f.already_saved_pence
    from jsonb_to_recordset(p_funds) as f (name text, amount_pence bigint, already_saved_pence bigint)
  ),
  created as (
    insert into public.funds (user_id, name, opening_pence)
    select uid, name, already_saved_pence from input
    returning id, name
  )
  select coalesce(jsonb_object_agg(created.id, input.amount_pence) filter (where input.amount_pence > 0), '{}')
  into v_split
  from created join input using (name);

  if p_savings_pence > 0 then
    insert into public.savings_prompts (user_id, period_id, status, split)
    values (uid, v_period_id, 'waiting', v_split);
  end if;

  return v_period_id;
end;
$$;

revoke execute on function public.complete_onboarding(int, date, date, bigint, bigint, jsonb, jsonb, text, text, date) from public, anon;
grant execute on function public.complete_onboarding(int, date, date, bigint, bigint, jsonb, jsonb, text, text, date) to authenticated;
