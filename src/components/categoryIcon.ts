import { flagFor } from "@/lib/calc";
import { iconNames, type IconName } from "@/components/ui/Icon";
import { SERIES, type Series } from "@/components/ui/series";
import type { CategoryRow } from "@/lib/data/types";

/** The icons offered for a category (the rest of the set is for the app's own controls). */
export const CATEGORY_ICONS: IconName[] = [
  "cart", "utensils", "coffee", "beer", "home", "zap", "water", "wifi", "phone",
  "bus", "train", "car", "fuel", "bike", "plane", "heart", "dumbbell", "pill", "scissors",
  "shirt", "bag", "gift", "film", "music", "tv", "gamepad", "ticket", "book", "graduation",
  "briefcase", "laptop", "baby", "paw", "sprout", "wrench", "repeat", "receipt", "bank",
  "hand-coins", "savings", "shield", "wallet", "globe", "idea", "calendar",
];

/** Words in a category's name → the icon it gets until one is picked. First match wins. */
const HINTS: [RegExp, IconName][] = [
  [/grocer|supermarket|food shop|tesco|lidl|超市|雜貨/i, "cart"],
  [/coffee|café|cafe|咖啡/i, "coffee"],
  [/\bpub\b|\bbar\b|drink|alcohol|beer|wine|酒/i, "beer"],
  [/eat|restaurant|takeaway|dining|lunch|dinner|social|餐|吃/i, "utensils"],
  [/fuel|petrol|diesel|gas station|加油/i, "fuel"],
  [/\bcar\b|parking|mot\b|汽車|停車/i, "car"],
  [/bike|cycl|單車|自行車/i, "bike"],
  [/train|rail|metro|捷運|火車/i, "train"],
  [/transport|travel ?card|bus|tube|taxi|uber|交通/i, "bus"],
  [/trip|holiday|flight|travel|vacation|旅/i, "plane"],
  [/broadband|internet|wi-?fi|網路/i, "wifi"],
  [/phone|mobile|手機/i, "phone"],
  [/electric|energy|power|電費/i, "zap"],
  [/water|水費/i, "water"],
  [/subscri|netflix|spotify|stream|membership|訂閱/i, "repeat"],
  [/\btv\b|television|電視/i, "tv"],
  [/cinema|movie|film|電影/i, "film"],
  [/music|concert|音樂/i, "music"],
  [/gam(e|ing)|playstation|xbox|nintendo|遊戲/i, "gamepad"],
  [/ticket|event|show|festival|票/i, "ticket"],
  [/rent|mortgage|hous|home|council|utilit|bill|房/i, "home"],
  [/gym|workout|sport|swim|健身|運動/i, "dumbbell"],
  [/pharm|medic|prescription|藥/i, "pill"],
  [/groom|hair|barber|beauty|nail|salon|美容|理髮/i, "scissors"],
  [/health|fitness|doctor|dentist|wellbeing|care|健康/i, "heart"],
  [/\bpets?\b|\bdogs?\b|\bcats?\b|\bvet\b|寵物/i, "paw"],
  [/kid|child|baby|nursery|school run|小孩|育兒/i, "baby"],
  [/course|tuition|school|\buni\b|university|education|class|學費|教育/i, "graduation"],
  [/book|reading|書/i, "book"],
  [/work|business|office|工作/i, "briefcase"],
  [/tech|laptop|computer|gadget|電腦/i, "laptop"],
  [/garden|plant|花園|植物/i, "sprout"],
  [/repair|maintenance|diy|tool|維修/i, "wrench"],
  [/lent|lend|\bowed?\b|borrow|借/i, "hand-coins"],
  [/credit card|信用卡/i, "credit-card"],
  [/clearpay|klarna|pay later|分期/i, "bag"],
  [/debt|loan|credit|bank|repay|貸|債/i, "bank"],
  [/emergency|rainy day|緊急/i, "umbrella"],
  [/invest|shares|stocks|投資/i, "chart-line"],
  [/sav|pension|儲蓄/i, "savings"],
  [/gift|present|birthday|christmas|禮/i, "gift"],
  [/insur|保險/i, "shield"],
  [/cloth|fashion|shoe|衣/i, "shirt"],
  [/shop|購物/i, "bag"],
];

/** The icon a category's name suggests, or null when nothing fits. */
export function suggestIcon(name: string): IconName | null {
  const hit = HINTS.find(([pattern]) => pattern.test(name));
  return hit ? hit[1] : null;
}

/** The category's saved icon when it is one of ours, else one its name suggests, else one for its kind. */
export function categoryIcon(category: Pick<CategoryRow, "icon" | "kind"> & { name?: string }): IconName {
  const chosen = iconNames.find((name) => name === category.icon);
  if (chosen) return chosen;
  const suggested = category.name ? suggestIcon(category.name) : null;
  if (suggested) return suggested;
  return category.kind === "need" ? "home" : "wallet";
}

/** A saved colour is a series slot, "1"…"8". */
export function parseColour(colour: string | null | undefined): Series | null {
  const n = Number(colour);
  return SERIES.find((s) => s === n) ?? null;
}

/**
 * Each category's colour: its saved one, else the next unused one in name order
 * (so existing categories get colours without anyone choosing), cycling past eight.
 */
export function categorySeries(categories: { id: string; name: string; colour: string | null }[]): Map<string, Series> {
  const out = new Map<string, Series>();
  const used = new Set<Series>();
  for (const c of categories) {
    const saved = parseColour(c.colour);
    if (saved) {
      out.set(c.id, saved);
      used.add(saved);
    }
  }
  const free = SERIES.filter((s) => !used.has(s));
  const pool: Series[] = free.length > 0 ? free : [...SERIES];
  let next = 0;
  for (const c of categories.toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (out.has(c.id)) continue;
    out.set(c.id, pool[next % pool.length]);
    next += 1;
  }
  return out;
}

/** The first colour no category uses yet (the first one when all are taken). */
export function freeColour(categories: { id: string; name: string; colour: string | null }[]): string {
  const used = new Set(categorySeries(categories).values());
  return String(SERIES.find((s) => !used.has(s)) ?? 1);
}

/** A fund's icon: the one picked, else one from its name, else the savings pot. */
export function fundIcon(fund: { icon: string | null; name: string }): IconName {
  return iconNames.find((n) => n === fund.icon) ?? suggestIcon(fund.name) ?? (flagFor(fund.name) ? "plane" : "savings");
}
