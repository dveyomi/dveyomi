-- 0029: how you're paid (R122, Settings › Budget dates).
--
-- A budget runs from one payday to the day before the next (src/lib/calc/payday.ts works the
-- dates out; the database only stores the settings):
--   profiles.pay_schedule    'monthly_date' (budget_start_day, as before), 'last_working_day' or
--                            'every_4_weeks' (from pay_anchor, which only that schedule has).
--   profiles.nonworking_rule a payday on a weekend or bank holiday moves to the working day
--                            'before' or 'after', or 'none' (doesn't move).
--   profiles.holiday_region  whose bank holidays count: GOV.UK's 'england-and-wales', 'scotland' or
--                            'northern-ireland'; null outside the UK. A budget not in £ moves for
--                            weekends only, whatever is stored here (the calc ignores it).
--   payday_overrides         months paid on a different day ("December 20th"), the owner's only.
--   bank_holidays            GOV.UK's list by region, written only by the server's job
--                            (/api/cron/bank-holidays, service_role), read by anyone signed in.
--
-- New profiles get R122's defaults: day before, England and Wales. Profiles that exist when this
-- runs keep their budget dates exactly as they are: nonworking_rule 'none' (a weekend payday
-- doesn't move, as before this migration), so no one's budget changes on release day. Whether they
-- should move to 'before' is David's call (decisions-for-david.md, Task 0b).

alter table public.profiles
  add column pay_schedule text not null default 'monthly_date'
    constraint profiles_pay_schedule_check check (pay_schedule in ('monthly_date', 'last_working_day', 'every_4_weeks')),
  add column pay_anchor date,
  add column nonworking_rule text not null default 'none'
    constraint profiles_nonworking_rule_check check (nonworking_rule in ('before', 'after', 'none')),
  add column holiday_region text
    constraint profiles_holiday_region_check check (holiday_region in ('england-and-wales', 'scotland', 'northern-ireland')),
  add constraint profiles_pay_anchor_check check ((pay_schedule = 'every_4_weeks') = (pay_anchor is not null));

-- Existing £ budgets get England and Wales (R122's default; with 'none' it changes nothing until
-- the owner picks a rule). Then the defaults for new profiles.
update public.profiles set holiday_region = 'england-and-wales' where currency = 'GBP';
alter table public.profiles
  alter column nonworking_rule set default 'before',
  alter column holiday_region set default 'england-and-wales';

-- payday_overrides -------------------------------------------------------------------------------
-- Keyed to the profile, so the Data API can read a profile with its overrides in one request.
create table public.payday_overrides (
  user_id uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  primary key (user_id, month)
);

alter table public.payday_overrides enable row level security;
revoke all on public.payday_overrides from anon, authenticated;
grant select, insert, update, delete on public.payday_overrides to authenticated;
grant select, insert, update, delete on public.payday_overrides to service_role;

create policy "payday_overrides: owner select" on public.payday_overrides for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "payday_overrides: owner insert" on public.payday_overrides for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "payday_overrides: owner update" on public.payday_overrides for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "payday_overrides: owner delete" on public.payday_overrides for delete to authenticated
  using ((select auth.uid()) = user_id);

-- bank_holidays ----------------------------------------------------------------------------------
-- Not a user's data: one shared list. Signed-in users read it (no write grant, so no write
-- policy); anon gets nothing; the job writes it as service_role, which bypasses RLS. The primary
-- key (region, date) serves the app's one query (a region's dates).
create table public.bank_holidays (
  region text not null check (region in ('england-and-wales', 'scotland', 'northern-ireland')),
  date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  primary key (region, date)
);

alter table public.bank_holidays enable row level security;
revoke all on public.bank_holidays from anon, authenticated;
grant select on public.bank_holidays to authenticated;
grant select, insert, update, delete on public.bank_holidays to service_role;

create policy "bank_holidays: signed-in select" on public.bank_holidays for select to authenticated
  using (true);
