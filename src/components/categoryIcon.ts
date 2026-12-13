import { iconNames, type IconName } from "@/components/ui/Icon";
import { SERIES, type Series } from "@/components/ui/series";
import type { CategoryRow } from "@/lib/data/types";

/** The icons offered for a category (the rest of the set is for the app's own controls). */
export const CATEGORY_ICONS: IconName[] = [
  "cart", "utensils", "bus", "plane", "home", "heart", "repeat", "phone", "bank", "savings",
  "gift", "shield", "wallet", "globe", "idea", "calendar", "chart", "pie",
];

/** Words in a category's name → the icon it gets until one is picked. First match wins. */
const HINTS: [RegExp, IconName][] = [
  [/grocer|supermarket|food shop|tesco|lidl|超市|雜貨/i, "cart"],
  [/eat|restaurant|takeaway|dining|lunch|dinner|social|coffee|café|cafe|餐|吃/i, "utensils"],
  [/transport|travel ?card|bus|train|tube|taxi|uber|fuel|petrol|car\b|交通/i, "bus"],
  [/trip|holiday|flight|travel|vacation|旅/i, "plane"],
  [/phone|mobile|broadband|internet|手機/i, "phone"],
  [/rent|mortgage|hous|home|council|utilit|bill|房/i, "home"],
  [/health|fitness|gym|swim|sport|doctor|medic|pharm|wellbeing|groom|care|健康|運動/i, "heart"],
  [/subscri|netflix|spotify|stream|membership|訂閱/i, "repeat"],
  [/debt|loan|credit|clearpay|klarna|bank|repay|貸|債/i, "bank"],
  [/sav|invest|pension|emergency|儲蓄/i, "savings"],
  [/gift|present|birthday|christmas|禮/i, "gift"],
  [/insur|保險/i, "shield"],
  [/shop|cloth|fashion|購物/i, "wallet"],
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
