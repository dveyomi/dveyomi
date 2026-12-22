import { DEFAULT_I18N, type I18n } from "@/i18n/format";
import type { IsoDate } from "@/lib/calc";
import { daysBetween } from "@/lib/calc";
import { isAmount, isRecord, MAX_NAME_LENGTH } from "./common";
import { isIsoDate } from "./expense";

/** A trip's fields and their checks, shared by the trip form and the server. Client-safe. */

export const MAX_PLACE_LENGTH = 100;
/** A trip can be up to a year long (366 days with a leap day). */
export const MAX_TRIP_DAYS = 366;

/** A known cost on a planned trip (flights, a stay…): an estimate, and the real price once booked. */
export type TripCostInput = { name: string; plannedPence: number; paidPence: number | null; booked: boolean };
/** A stop inside a trip (multi-stop, option A). */
export type TripStopInput = { place: string; flag: string | null; startDate: IsoDate; endDate: IsoDate };

/**
 * A checked trip. The place is typed text (null when left empty), never coordinates. `flag` and
 * `budgetPence` are left as they are when not given; `costs` and `stops` are only read when creating it.
 */
export type TripInput = {
  name: string;
  place: string | null;
  startDate: IsoDate;
  endDate: IsoDate;
  flag?: string | null;
  budgetPence?: number | null;
  costs?: TripCostInput[];
  /** New trip's stops (H3-15), added in date order once the trip exists. */
  stops?: TripStopInput[];
};
export type TripField = "name" | "place" | "startDate" | "endDate" | "budget";
export type TripValidation = { ok: true; input: TripInput } | { ok: false; error: string; field?: TripField };

/** Checks untrusted trip input: a name (trimmed, 1–50), an optional place (≤100), real dates, the end on or after the start, at most a year. */
export function validateTrip(raw: unknown, i18n: I18n = DEFAULT_I18N): TripValidation {
  const fail = (error: string, field?: TripField): TripValidation => ({ ok: false, error, ...(field ? { field } : {}) });
  if (!isRecord(raw)) return fail(i18n.m.tripChecks.missing);

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return fail(i18n.m.tripChecks.name, "name");
  if (name.length > MAX_NAME_LENGTH) return fail(i18n.m.tripChecks.nameLength(MAX_NAME_LENGTH), "name");

  if (raw.place !== undefined && raw.place !== null && typeof raw.place !== "string") return fail(i18n.m.tripChecks.place, "place");
  const place = typeof raw.place === "string" ? raw.place.trim() : "";
  if (place.length > MAX_PLACE_LENGTH) return fail(i18n.m.tripChecks.placeLength(MAX_PLACE_LENGTH), "place");

  if (!isIsoDate(raw.startDate)) return fail(i18n.m.tripChecks.start, "startDate");
  if (!isIsoDate(raw.endDate)) return fail(i18n.m.tripChecks.end, "endDate");
  if (raw.endDate < raw.startDate) return fail(i18n.m.tripChecks.endBeforeStart, "endDate");
  if (daysBetween(raw.startDate, raw.endDate) + 1 > MAX_TRIP_DAYS) return fail("A trip can be up to a year long.", "endDate");

  const flag = raw.flag === undefined ? undefined : typeof raw.flag === "string" && raw.flag.trim() && raw.flag.length <= 16 ? raw.flag.trim() : null;
  const budget = raw.budgetPence;
  if (budget !== undefined && budget !== null && !isAmount(budget, 1, i18n.currency)) return fail(i18n.m.tripChecks.budget, "budget");
  let costs: TripCostInput[] | undefined;
  if (raw.costs !== undefined) {
    if (!Array.isArray(raw.costs) || raw.costs.length > 20) return fail(i18n.m.tripChecks.missing);
    costs = [];
    for (const c of raw.costs) {
      const checked = validateTripCost(c, i18n);
      if (!checked.ok) return fail(checked.error, "budget");
      costs.push(checked.input);
    }
  }
  let stops: TripStopInput[] | undefined;
  if (raw.stops !== undefined) {
    if (!Array.isArray(raw.stops) || raw.stops.length > 20) return fail(i18n.m.tripChecks.missing);
    stops = [];
    for (const st of raw.stops) {
      const checked = validateTripStop(st, i18n);
      if (!checked.ok) return fail(checked.error);
      stops.push(checked.input);
    }
  }
  return {
    ok: true,
    input: {
      name,
      place: place || null,
      startDate: raw.startDate,
      endDate: raw.endDate,
      ...(flag !== undefined ? { flag } : {}),
      ...(budget !== undefined ? { budgetPence: (budget as number | null) ?? null } : {}),
      ...(costs ? { costs } : {}),
      ...(stops ? { stops } : {}),
    },
  };
}

/** A known cost: a name (1–50), an estimate (£0 or more), and the price paid once booked. */
export function validateTripCost(raw: unknown, i18n: I18n = DEFAULT_I18N): { ok: true; input: TripCostInput } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: i18n.m.tripChecks.missing };
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name || name.length > MAX_NAME_LENGTH) return { ok: false, error: i18n.m.tripChecks.costName };
  if (!isAmount(raw.plannedPence, 0, i18n.currency)) return { ok: false, error: i18n.m.tripChecks.costAmount };
  const booked = raw.booked === true;
  const paid = raw.paidPence === undefined || raw.paidPence === null ? null : raw.paidPence;
  if (paid !== null && !isAmount(paid, 0, i18n.currency)) return { ok: false, error: i18n.m.tripChecks.costAmount };
  return { ok: true, input: { name, plannedPence: raw.plannedPence as number, paidPence: booked ? ((paid as number | null) ?? (raw.plannedPence as number)) : null, booked } };
}

/** A stop: a place (1–50), an optional flag, and dates (end on or after start). */
export function validateTripStop(raw: unknown, i18n: I18n = DEFAULT_I18N): { ok: true; input: TripStopInput } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: i18n.m.tripChecks.missing };
  const place = typeof raw.place === "string" ? raw.place.trim() : "";
  if (!place || place.length > MAX_NAME_LENGTH) return { ok: false, error: i18n.m.tripChecks.name };
  if (!isIsoDate(raw.startDate) || !isIsoDate(raw.endDate) || raw.endDate < raw.startDate) return { ok: false, error: i18n.m.tripChecks.endBeforeStart };
  const flag = typeof raw.flag === "string" && raw.flag.trim() && raw.flag.length <= 16 ? raw.flag.trim() : null;
  return { ok: true, input: { place, flag, startDate: raw.startDate, endDate: raw.endDate } };
}
