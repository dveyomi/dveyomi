-- 0026: six home currencies (docs/design/language.md, decided 16 Dec).
--
-- profiles.currency was limited to GBP and TWD (0015). It now also allows EUR, USD, JPY and NGN.
-- Amounts are still never converted: the currency only changes how amounts are written (2 decimals
-- for GBP, EUR, USD and NGN; whole units for TWD and JPY, still stored in hundredths). Cash on a trip
-- could already be in any currency (0016), so trip rates need no change.

alter table public.profiles
  drop constraint profiles_currency_check,
  add constraint profiles_currency_check check (currency in ('GBP', 'EUR', 'USD', 'TWD', 'JPY', 'NGN'));
