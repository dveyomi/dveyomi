-- 0045 · Sign-in fills a new profile's language and currency once (Task 7 fix round). Local only until release.
--
-- The sign-in callback gives someone without a budget the language picked on sign-in, or the phone's,
-- and the phone region's currency (R114, R116, R118). It used to do so on every sign-in, so someone
-- who chose Set up later and then picked a language or currency in Settings (I2) was reset on their
-- next sign-in from another browser. This stamp says the defaults were filled; the callback's update
-- only touches a profile without one. Profiles that exist already keep what they have.

alter table public.profiles add column signin_defaults_at timestamptz;

update public.profiles set signin_defaults_at = now() where signin_defaults_at is null;
