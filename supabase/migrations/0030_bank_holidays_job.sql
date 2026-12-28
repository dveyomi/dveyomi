-- 0030: fetch GOV.UK's bank holidays every week (R122).
--
-- pg_cron runs private.request_bank_holidays_run() on Mondays at 03:17 UTC. Like the recurring
-- job (0007), it POSTs to <app_url>/api/cron/bank-holidays with `Authorization: Bearer
-- <cron_secret>`, both read from Supabase Vault (secrets app_url and cron_secret). With either
-- missing it does nothing and returns null, so a local or preview database never calls out. The
-- route reads https://www.gov.uk/bank-holidays.json and upserts every region into bank_holidays
-- (0029); when GOV.UK can't be read the stored list stays as it was.
--
-- It runs as the job's owner (postgres), which can read the Vault; nobody else may call it.
create function private.request_bank_holidays_run()
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if coalesce(btrim(v_url), '') = '' or coalesce(btrim(v_secret), '') = '' then
    return null;
  end if;
  return net.http_post(
    url := rtrim(btrim(v_url), '/') || '/api/cron/bank-holidays',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;

revoke execute on function private.request_bank_holidays_run() from public, anon, authenticated;

-- pg_cron and pg_net are on Supabase (hosted and the local image); 0007 created both where they
-- exist. Where a database lacks them the migration still applies, without the job.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('bank-holidays', '17 3 * * 1', 'select private.request_bank_holidays_run()');
  else
    raise notice 'pg_cron or pg_net is not installed: the weekly bank-holidays job was not scheduled';
  end if;
end;
$$;
