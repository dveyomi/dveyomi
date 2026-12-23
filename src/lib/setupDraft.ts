import type { IsoDate, PaySettings } from "@/lib/calc";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/locale";

/** Where setup's answers wait between visits (R117: stop any time, what's done is kept). */
export const SETUP_DRAFT_KEY = "pocket.setup";
/** Raise this when SetupDraft changes shape: an older draft is then ignored, not misread. */
export const SETUP_DRAFT_VERSION = 1;
/** Fired on this tab when the draft is stored or cleared ("storage" only reaches other tabs). */
export const SETUP_DRAFT_EVENT = "pocket-setup-draft";

export type SetupKind = "need" | "want";
export type SetupDraft = {
  step: 0 | 1 | 2 | 3;
  pay: { schedule: PaySettings["schedule"]; startDay: number; anchor: IsoDate | null };
  currency: CurrencyCode;
  incomeText: string;
  ticked: string[];
  own: { name: string; kind: SetupKind }[];
  idea: number | null;
  fundName: string;
  fundText: string | null;
};

const SCHEDULES: readonly string[] = ["monthly_date", "last_working_day", "every_4_weeks"] satisfies PaySettings["schedule"][];
const isIso = (v: unknown): v is IsoDate => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** Each field is checked on its own: one that fails is dropped (so setup uses its default), the rest kept. */
const FIELDS: { [K in keyof SetupDraft]: (v: unknown) => boolean } = {
  step: (v) => v === 0 || v === 1 || v === 2 || v === 3,
  pay: (v) => {
    if (typeof v !== "object" || v === null) return false;
    const p = v as Record<string, unknown>;
    return (
      typeof p.schedule === "string" &&
      SCHEDULES.includes(p.schedule) &&
      Number.isInteger(p.startDay) &&
      (p.startDay as number) >= 1 &&
      (p.startDay as number) <= 31 &&
      (p.anchor === null || isIso(p.anchor))
    );
  },
  currency: (v) => typeof v === "string" && (CURRENCY_CODES as readonly string[]).includes(v),
  incomeText: (v) => typeof v === "string",
  ticked: isStrings,
  own: (v) =>
    Array.isArray(v) &&
    v.every((o) => typeof o === "object" && o !== null && typeof o.name === "string" && (o.kind === "need" || o.kind === "want")),
  idea: (v) => v === null || (Number.isInteger(v) && (v as number) >= 0),
  fundName: (v) => typeof v === "string",
  fundText: (v) => v === null || typeof v === "string",
};

/**
 * The stored draft's valid fields, or null when there is none, it isn't this version, or it was
 * left by someone else signed in on this browser (their answers are never shown to the next person).
 */
export function readSetupDraft(raw: string | null, userId: string): Partial<SetupDraft> | null {
  let parsed: unknown;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
  const d = parsed as Record<string, unknown>;
  if (d.v !== SETUP_DRAFT_VERSION || d.user !== userId) return null;
  const out: Partial<Record<keyof SetupDraft, unknown>> = {};
  for (const key of Object.keys(FIELDS) as (keyof SetupDraft)[]) if (FIELDS[key](d[key])) out[key] = d[key];
  return out as Partial<SetupDraft>;
}

export function setupDraftJson(draft: SetupDraft, userId: string): string {
  return JSON.stringify({ v: SETUP_DRAFT_VERSION, user: userId, ...draft });
}

/** Stores the draft; false when the browser won't (private browsing). */
export function storeSetupDraft(draft: SetupDraft, userId: string): boolean {
  return storeRaw(setupDraftJson(draft, userId));
}

export function storeRaw(json: string): boolean {
  try {
    localStorage.setItem(SETUP_DRAFT_KEY, json);
    window.dispatchEvent(new Event(SETUP_DRAFT_EVENT));
    return true;
  } catch {
    return false;
  }
}

/** Forgets the draft: on finishing setup, signing out and deleting the account. */
export function clearSetupDraft(options: { quiet?: boolean } = {}) {
  try {
    localStorage.removeItem(SETUP_DRAFT_KEY);
    if (!options.quiet) window.dispatchEvent(new Event(SETUP_DRAFT_EVENT));
  } catch {
    // Nothing stored, or storage is off.
  }
}
