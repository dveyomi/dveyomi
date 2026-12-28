import type { IsoDate } from "@/lib/calc";
import { isCashCurrency, parseLocal } from "@/lib/cashCurrency";
import { expenseDateRange, isIsoDate } from "@/lib/validation/expense";

/** One spoken purchase, ready for the review list: cash in a local currency, or card in the home currency. */
export type VoiceEntry = {
  name: string;
  paidWith: "card" | "cash";
  /** The currency said: the home one for card, a local one for cash. */
  currency: string;
  /** Hundredths of `currency` (pence for the home currency). */
  amount: number;
  /** One of the user's categories, or null when nothing fitted. */
  categoryId: string | null;
  date: IsoDate;
  /** The word as it was heard, when the name was fixed from it ("boats" for Boots): the check screen asks. */
  heard?: string;
  /** The amount said first and then corrected ("142, which was 14.20" → "142"). */
  correctedFrom?: string;
  /** A pounds bill paid from home even on a trip's dates (Spotify, rent): starts At home (R26). */
  atHome?: true;
};

export type VoiceContext = {
  today: IsoDate;
  /** The user's home currency code, e.g. GBP. */
  home: string;
  categories: { id: string; name: string; kind: "need" | "want" }[];
  /** Currencies the user holds cash in, newest first. */
  cashCurrencies: string[];
};

/** What Claude returns: a strict JSON schema, every field required. */
export const VOICE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["entries"],
  properties: {
    entries: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "amount", "currency", "categoryId", "date", "heard", "correctedFrom", "atHome"],
        properties: {
          name: { type: "string", description: "What was bought, short, as the person would name it, with mishearings fixed." },
          amount: { type: "string", description: "The final amount as plain digits with an optional decimal point, e.g. 35 or 3.50." },
          currency: { type: "string", description: "ISO 4217 code." },
          categoryId: { type: ["string", "null"], description: "The id of the best-fitting category, or null." },
          date: { type: "string", description: "YYYY-MM-DD." },
          heard: { type: ["string", "null"], description: "The word as heard, when the name was fixed from a mishearing; else null." },
          correctedFrom: { type: ["string", "null"], description: "The amount said first, when it was corrected; else null." },
          atHome: { type: "boolean", description: "True for a bill or subscription paid from home, e.g. Spotify or rent." },
        },
      },
    },
  },
} as const;

/** "Saturday 12 December 2026", so Claude can work out "yesterday" or "on Friday". */
function longDate(d: IsoDate): string {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(",", "");
}

/** The instructions and the person's words, for turning speech into expenses. */
export function buildVoicePrompt(text: string, ctx: VoiceContext): { system: string; user: string } {
  const categories = ctx.categories.map((c) => `- "${c.id}": ${c.name} (${c.kind})`).join("\n");
  const cash = ctx.cashCurrencies.length > 0 ? ctx.cashCurrencies.join(", ") : "none";
  const system = `You turn what someone said or typed about their spending into a list of expenses for a budgeting app.

Today is ${longDate(ctx.today)} (${ctx.today}). Their home currency is ${ctx.home}. They hold cash in: ${cash}.

Rules:
- One entry per purchase. Keep the order they said them in.
- If they correct themselves ("600, which was 60"), keep only the corrected amount.
- A currency said once applies to the amounts after it until another is said. With none said, use ${ctx.home}.
- Fix obvious mishearings of food or item names (e.g. "squares" at a night market is likely "squid").
- Dates: today unless they say otherwise ("yesterday", "on Friday", "12 Dec"), worked out from today's date above. A day said once, including at the top before a list (e.g. "Yesterday:" then the purchases), applies to every purchase after it until another day is said. Never a future date.
- Pick the category whose name fits best from this list, by id. Use null only if none fits at all.
${categories}
- Leave out anything that isn't a purchase with an amount.
- "heard": when you fixed a misheard name, the word as it was heard (e.g. "squares"); otherwise null.
- "correctedFrom": when they corrected an amount, the first amount said (e.g. "600"); otherwise null.
- "atHome": true only for a bill or subscription paid from home whatever the date (e.g. Spotify, Netflix, rent, a phone bill); otherwise false.`;
  return { system, user: text };
}

/** Checks Claude's answer and keeps only entries the app can save; anything malformed is dropped. */
export function normaliseEntries(raw: unknown, ctx: VoiceContext): VoiceEntry[] {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { entries?: unknown }).entries)) return [];
  const ids = new Set(ctx.categories.map((c) => c.id));
  const { min } = expenseDateRange(ctx.today);
  const out: VoiceEntry[] = [];
  for (const e of (raw as { entries: unknown[] }).entries) {
    if (!e || typeof e !== "object") continue;
    const r = e as Record<string, unknown>;
    const name = typeof r.name === "string" ? r.name.trim().slice(0, 80) : "";
    const currency = typeof r.currency === "string" ? r.currency.trim().toUpperCase() : ctx.home;
    if (!name || (currency !== ctx.home && !isCashCurrency(currency))) continue;
    const amount = typeof r.amount === "string" ? parseLocal(r.amount.trim(), currency) : null;
    if (amount === null || amount <= 0) continue;
    const date = typeof r.date === "string" && isIsoDate(r.date) && r.date <= ctx.today && r.date >= min ? r.date : ctx.today;
    const categoryId = typeof r.categoryId === "string" && ids.has(r.categoryId) ? r.categoryId : null;
    const heard = typeof r.heard === "string" ? r.heard.trim().slice(0, 40) : "";
    const correctedFrom = typeof r.correctedFrom === "string" ? r.correctedFrom.trim().slice(0, 20) : "";
    out.push({
      name,
      paidWith: currency === ctx.home ? "card" : "cash",
      currency,
      amount,
      categoryId,
      date,
      ...(heard ? { heard } : {}),
      ...(correctedFrom ? { correctedFrom } : {}),
      ...(r.atHome === true ? { atHome: true as const } : {}),
    });
  }
  return out;
}
