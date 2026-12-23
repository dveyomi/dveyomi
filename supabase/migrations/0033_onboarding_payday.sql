-- 0033: onboarding's first budget follows the payday rule (R122).
--
-- complete_onboarding (0004) refused a period unless it started on the start day's date. With
-- nonworking_rule 'before' for everyone (0029; David, 21 Dec: "Everyone at release"), the app starts
-- the first budget on the working day before a payday on a weekend or bank holiday (paid on the
-- 25th: Sun 25 Oct 2026 -> Fri 23 Oct), which 0004 refused, so onboarding failed on those days.
-- This replaces the function, unchanged but for that check: the start must be a payday the
-- profile's settings give, worked out as src/lib/calc/payday.ts does (schedule, months paid on
-- another day, the rule, the region's bank holidays; weekends only for a budget not in £). The
-- unmoved date is refused when the rule moves it. Same signature, grants and errors (22023).
-- The rule is private.is_payday, which 0034's edit_targets uses too.

-- private.is_payday: whether p_date is a payday for these settings, worked out as
-- src/lib/calc/payday.ts does (src/lib/data/paydayParity.db.test.ts compares the two on every day
-- of 2026-27 for every schedule, rule and region). The nominal payday is the start day's date (the
-- month's last day, for 29-31 in a shorter month; a month in p_overrides, {"12": 20}, uses its own
-- day), the last day of the month, or every 4 weeks from p_anchor. It moves to the working day
-- before or after when it falls on a weekend or one of p_region's bank holidays (weekends only when
-- p_region is null); the last working day always steps back. A moved payday can cross into the month
-- before or after, so the nominal dates of three months, or three 4-weekly dates, are tried.
create function private.is_payday(
  p_date date,
  p_schedule text,
  p_start_day int,
  p_anchor date,
  p_rule text,
  p_region text,
  p_overrides jsonb
)
returns boolean
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_nominal date;
  v_day date;
begin
  for k in -1..1 loop
    if p_schedule = 'every_4_weeks' then
      v_nominal := p_anchor + 28 * (floor((p_date - p_anchor) / 28.0)::int + k);
    else
      v_nominal := (date_trunc('month', p_date) + make_interval(months => k))::date;
      v_nominal := v_nominal + (least(
        case when p_schedule = 'last_working_day' then 31
             else coalesce((p_overrides ->> extract(month from v_nominal)::int::text)::int, p_start_day) end,
        extract(day from (v_nominal + interval '1 month - 1 day'))::int) - 1);
    end if;
    v_day := v_nominal;
    if p_schedule = 'last_working_day' or p_rule <> 'none' then
      while extract(isodow from v_day) in (6, 7)
         or exists (select 1 from public.bank_holidays h where h.region = p_region and h.date = v_day) loop
        v_day := v_day + case when p_schedule = 'last_working_day' or p_rule = 'before' then -1 else 1 end;
      end loop;
    end if;
    if v_day = p_date then
      return true;
    end if;
  end loop;
  return false;
end;
$$;

revoke execute on function private.is_payday(date, text, int, date, text, text, jsonb) from public, anon;
grant execute on function private.is_payday(date, text, int, date, text, text, jsonb) to authenticated;

create or replace function public.complete_onboarding(
  p_start_day int,
  p_start date,
  p_end date,
  p_income_pence bigint,
  p_savings_pence bigint,
  p_categories jsonb,
  p_funds jsonb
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
begin
  if uid is null then
    raise exception 'complete_onboarding: not signed in' using errcode = '42501';
  end if;

  -- Serialise this user's onboarding calls, reading the pay settings the dates must follow.
  select p.pay_schedule, p.pay_anchor, p.nonworking_rule, case when p.currency = 'GBP' then p.holiday_region end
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
             where c.amount_pence is null or c.amount_pence <= 0)
     or exists (select 1 from jsonb_to_recordset(p_funds) as f (amount_pence bigint, already_saved_pence bigint)
                where f.amount_pence is null or f.amount_pence < 0
                   or f.already_saved_pence is null or f.already_saved_pence < 0) then
    raise exception 'complete_onboarding: category amounts must be positive, fund amounts zero or more'
      using errcode = '22023';
  end if;

  if p_start_day is null or p_start_day not between 1 and 31 or p_start is null or p_end is null or p_end < p_start then
    raise exception 'complete_onboarding: % to % is not a period for start day %', p_start, p_end, p_start_day
      using errcode = '22023';
  end if;

  -- The period must start on a payday the pay settings give (private.is_payday, R122).
  v_is_payday := private.is_payday(p_start, v_schedule, p_start_day, v_anchor, v_rule, v_region,
    (select coalesce(jsonb_object_agg(o.month::text, o.day), '{}'::jsonb) from public.payday_overrides o where o.user_id = uid));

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

  update public.profiles set budget_start_day = p_start_day where user_id = uid;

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
  insert into public.allocations (user_id, period_id, category_id, amount_pence)
  select uid, v_period_id, created.id, input.amount_pence
  from created join input using (name);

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

revoke execute on function public.complete_onboarding(int, date, date, bigint, bigint, jsonb, jsonb) from public, anon;
grant execute on function public.complete_onboarding(int, date, date, bigint, bigint, jsonb, jsonb) to authenticated;
