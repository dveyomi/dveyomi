/** I6 and A2p's pay settings, checked the same in the form and on the server. Client-safe. */
import { HOLIDAY_REGIONS, NONWORKING_RULES, PAY_SCHEDULES, type PaySettings } from "@/lib/calc";
import { isIsoDate } from "./expense";

const isDay = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 31;

/** Untrusted pay settings as PaySettings, or null. Only every 4 weeks keeps an anchor (the database's pairing). */
export function checkPaySettings(raw: unknown): PaySettings | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const schedule = PAY_SCHEDULES.find((s) => s === r.schedule);
  const nonworking = NONWORKING_RULES.find((s) => s === r.nonworking);
  if (!schedule || !nonworking || !isDay(r.startDay)) return null;
  const region = r.region === null ? null : HOLIDAY_REGIONS.find((s) => s === r.region);
  if (region === undefined) return null;
  let anchor: string | null = null;
  if (schedule === "every_4_weeks") {
    if (typeof r.anchor !== "string" || !isIsoDate(r.anchor)) return null;
    anchor = r.anchor;
  }
  if (typeof r.overrides !== "object" || r.overrides === null || Array.isArray(r.overrides)) return null;
  const overrides: Record<number, number> = {};
  for (const [k, v] of Object.entries(r.overrides)) {
    const month = Number(k);
    if (!Number.isInteger(month) || month < 1 || month > 12 || !isDay(v)) return null;
    overrides[month] = v;
  }
  return { schedule, startDay: r.startDay, anchor, nonworking, region, overrides };
}
