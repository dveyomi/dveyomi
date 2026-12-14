import type { IsoDate } from "./dates";

/**
 * About how much to put in each month to reach a fund's target by its date: what is
 * left ÷ the months to go (at least one), rounded up to the pound. Null without a
 * target or a date, or once the target is reached.
 */
export function monthlyToTarget(targetPence: number | null, savedPence: number, today: IsoDate, targetDate: IsoDate | null): number | null {
  if (targetPence === null || targetDate === null) return null;
  const left = targetPence - savedPence;
  if (left <= 0) return null;
  const months = Math.max(
    1,
    (Number(targetDate.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + (Number(targetDate.slice(5, 7)) - Number(today.slice(5, 7))),
  );
  return Math.ceil(left / months / 100) * 100;
}
