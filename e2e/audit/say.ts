import type { Page } from "@playwright/test";
import { makeFormat, type Format } from "../../src/i18n/format";
import { enGB, zhTW, type Messages } from "../../src/i18n/messages";

// A shot's steps find what to tap by the words the screen shows in the variant's own language, from the app's
// own messages and formats, never by English text: an English label isn't on the Chinese screen, and the
// Chinese shot would be measured on the wrong state (Task 13, review 1).

/** Stands for any argument of a message function: `rx(m.budget.moreFor(ANY))`. */
export const ANY = "\u0000";

export type Words = { m: Messages; fmt: Format; zh: boolean };

/** The variant's messages and formats, from the locale cookie openShot set (£ in every audit account). */
export async function words(page: Page): Promise<Words> {
  const zh = (await page.context().cookies()).some((c) => c.name === "locale" && c.value === "zh-TW");
  return { m: zh ? zhTW : enGB, fmt: makeFormat(zh ? "zh-TW" : "en-GB", "GBP"), zh };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A message (or several) as an accessible-name pattern; ANY matches anything. Whole name unless `how` says otherwise. */
export function rx(text: string | string[], how: "whole" | "start" | "within" = "whole"): RegExp {
  const alts = (Array.isArray(text) ? text : [text]).map((t) => escape(t).split(ANY).join(".*?"));
  const body = alts.length === 1 ? alts[0] : `(?:${alts.join("|")})`;
  return new RegExp(how === "whole" ? `^${body}$` : how === "start" ? `^${body}` : body);
}

/** For a message function's number argument (a count): any value. */
export const anyNumber = ANY as unknown as number;
