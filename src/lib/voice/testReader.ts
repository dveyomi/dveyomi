import { addDays } from "@/lib/calc/dates";
import { suggestionFor } from "@/lib/calc/suggestCategory";
import type { VoiceContext } from "./entries";

/** Mishearings the local stand-in fixes, as Claude would. */
const FIXES: Record<string, string> = { squares: "Squid", boats: "Boots" };
const SHOPPING = /\b(case|shirt|bag|socks)\b/i;
const AT_HOME = /\b(spotify|netflix|rent)\b/i;
const LOCAL = /taiwanese dollars|nt\$|nt dollars/i;

const firstWith = (ctx: VoiceContext, pattern: RegExp) => ctx.categories.find((c) => pattern.test(c.name))?.id ?? null;

/**
 * A stand-in for Claude in the local design audit only (the test clock on, no API key): reads plain
 * "name amount" lists the way the voice boards do (C11, CT11), in Claude's answer shape, so the check screen
 * can be shown without a network call. It knows "yesterday", "Taiwanese dollars", "on my card", "X, which
 * was Y" and two mishearings. Never used when a key is set.
 */
export function readEntriesForTest(text: string, ctx: VoiceContext): { entries: Record<string, unknown>[] } {
  const date = /\byesterday\b/i.test(text) ? addDays(ctx.today, -1) : ctx.today;
  const local = ctx.cashCurrencies[0] ?? "TWD";
  const marked = text.replace(/(\d+(?:\.\d+)?)\s*,?\s*which was\s+(\d+(?:\.\d+)?)/gi, "$2 ~from:$1");
  let currency = ctx.home;
  const entries: Record<string, unknown>[] = [];
  for (const clause of marked.split(/,|\.(?=\s|$)|\band\b/i)) {
    if (LOCAL.test(clause)) currency = local;
    if (/on my card/i.test(clause)) currency = ctx.home;
    const amount = clause.match(/(\d+(?:\.\d+)?)/);
    if (!amount) continue;
    const own = /\bpounds\b|£/i.test(clause) ? ctx.home : currency;
    const from = clause.match(/~from:(\d+(?:\.\d+)?)/);
    const said = clause
      .slice(0, amount.index)
      .replace(/^\s*(?:a|an|the)\s+/i, "")
      .replace(/\bon my card\b/i, "")
      .trim();
    if (!said) continue;
    const heard = FIXES[said.toLowerCase()] ? said.toLowerCase() : null;
    const name = heard ? FIXES[heard] : said.charAt(0).toUpperCase() + said.slice(1);
    const categoryId =
      suggestionFor(name, new Map(), ctx.categories)?.categoryId ??
      (SHOPPING.test(name) ? firstWith(ctx, /shop/i) : null) ??
      firstWith(ctx, /eat|social|餐/i);
    entries.push({ name, amount: amount[1], currency: own, categoryId, date, heard, correctedFrom: from ? from[1] : null, atHome: AT_HOME.test(name) });
  }
  return { entries };
}
