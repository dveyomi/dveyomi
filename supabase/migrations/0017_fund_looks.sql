-- Funds look like spending categories (spec 2026-12-13, step 3): an icon and a
-- colour each, and a kind ('saving' now; 'trip' for a trip's own money, step 5).
--
-- icon: a Lucide icon name, or null to follow the fund's name.
-- colour: a palette slot "1".."8", like categories.colour.
-- Existing funds get a colour each, in name order per user, cycling 1..8.

alter table public.funds
  add column icon text check (icon is null or icon ~ '^[a-z][a-z-]{0,29}$'),
  add column colour text check (colour is null or colour ~ '^[1-8]$'),
  add column kind text not null default 'saving' check (kind in ('saving', 'trip'));

update public.funds f
set colour = (((n.rn - 1) % 8) + 1)::text
from (
  select id, row_number() over (partition by user_id order by lower(name), id) as rn
  from public.funds
) n
where n.id = f.id and f.colour is null;
