-- 0026: undo_leftover refuses a budget that close_older_reviews closed (0024, R21).
--
-- A closed budget is marked reviewed with closed_unreviewed = true and has no leftover_movements, so
-- 0021's undo_leftover found nothing to block it: it set reviewed_at back to null and left
-- closed_unreviewed true. The late-change trigger could then pick that reopened budget as a target
-- and the change would be lost, since nothing counts a closed budget. Now it refuses (PT423, "this
-- review can't be undone"), changing nothing. Otherwise the same function as 0021.

create or replace function public.undo_leftover(p_period_id uuid, p_today date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_period public.budget_periods;
  v_move public.leftover_movements;
begin
  if uid is null then
    raise exception 'undo_leftover: not signed in' using errcode = '42501';
  end if;
  if p_period_id is null or p_today is null
     or p_today not between current_date - 1 and current_date + 1 then
    raise exception 'undo_leftover: a period and today''s date are needed' using errcode = '22023';
  end if;

  perform 1 from public.profiles where user_id = uid for update;

  select * into v_period from public.budget_periods where id = p_period_id and user_id = uid for update;
  if not found then
    raise exception 'undo_leftover: no such period' using errcode = 'P0002';
  end if;
  if v_period.reviewed_at is null then
    raise exception 'undo_leftover: this period has not been reviewed' using errcode = 'PT409';
  end if;
  if v_period.closed_unreviewed then
    raise exception 'undo_leftover: this budget was closed without a review' using errcode = 'PT423';
  end if;
  if exists (select 1 from public.leftover_movements
             where user_id = uid and period_id = v_period.id
               and (kind <> 'leftover' or (destination = 'fund' and fund_movement_id is null))) then
    raise exception 'undo_leftover: this review can''t be undone' using errcode = 'PT423';
  end if;
  if exists (select 1 from public.carry_adjustments
             where user_id = uid and source_period_id = v_period.id and reason = 'late_change') then
    raise exception 'undo_leftover: a later change to this budget was already carried' using errcode = 'PT423';
  end if;

  for v_move in
    select * from public.leftover_movements where user_id = uid and period_id = v_period.id for update
  loop
    if v_move.destination = 'fund' then
      perform 1 from public.funds where id = v_move.fund_id and user_id = uid for update;
      if private.fund_balance(uid, v_move.fund_id) < v_move.amount_pence then
        raise exception 'undo_leftover: the fund holds less than the review put in' using errcode = 'PT402';
      end if;
      delete from public.fund_movements where id = v_move.fund_movement_id and user_id = uid;
    elsif v_move.carried_to_period_id is not null then
      update public.budget_periods
      set unassigned_carry_pence = unassigned_carry_pence - v_move.amount_pence
      where id = v_move.carried_to_period_id and user_id = uid;
    end if;
  end loop;

  delete from public.leftover_movements where user_id = uid and period_id = v_period.id;
  update public.budget_periods set reviewed_at = null where id = v_period.id and user_id = uid;
end;
$$;

revoke execute on function public.undo_leftover(uuid, date) from public, anon;
grant execute on function public.undo_leftover(uuid, date) to authenticated;
