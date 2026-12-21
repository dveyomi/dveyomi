import { nameKey } from "./recurring";

/** A kind of spending: shop names and words that mean it, and what a category for it tends to be called. */
type Group = { words: string[]; category: RegExp };

const GROUPS: Group[] = [
  {
    words: ["tesco", "sainsbury", "sainsburys", "sainsbury's", "lidl", "aldi", "waitrose", "asda", "morrisons", "co-op", "coop", "ocado", "iceland", "m&s food", "groceries", "全聯", "家樂福", "頂好", "美廉社", "買菜"],
    category: /grocer|food shop|supermarket|食品|雜貨|超市|買菜/i,
  },
  {
    words: ["uber", "tfl", "bus", "train", "tube", "trainline", "bolt", "taxi", "petrol", "parking", "oyster", "捷運", "高鐵", "台鐵", "公車", "計程車", "悠遊卡"],
    category: /transport|travel|commut|交通/i,
  },
  {
    words: ["nando's", "nandos", "pret", "costa", "starbucks", "coffee", "mcdonald's", "mcdonalds", "kfc", "deliveroo", "just eat", "uber eats", "restaurant", "lunch", "dinner", "brunch", "takeaway", "pub", "咖啡", "餐廳", "便當", "夜市", "早餐", "午餐", "晚餐"],
    category: /eat|restaurant|dining|food out|takeaway|social|餐/i,
  },
  {
    words: ["rent", "council tax", "mortgage", "房租", "房貸", "管理費"],
    category: /hous|home|rent|住|房/i,
  },
  {
    words: ["phone", "mobile", "energy", "electric", "electricity", "gas", "water", "broadband", "internet", "wifi", "電話", "手機", "電費", "水費", "瓦斯", "網路"],
    category: /bill|utilit|帳單|水電/i,
  },
  {
    words: ["netflix", "spotify", "disney", "disney+", "amazon prime", "prime", "icloud", "youtube premium", "訂閱"],
    category: /subscri|訂閱/i,
  },
  {
    words: ["cinema", "netflix", "spotify", "disney", "game", "games", "concert", "電影", "演唱會"],
    category: /fun|entertain|leisure|娛樂|休閒/i,
  },
  {
    words: ["boots", "superdrug", "pharmacy", "gym", "dentist", "barber", "haircut", "藥局", "牙醫", "健身", "理髮"],
    category: /health|gym|fitness|groom|personal care|健康|美容/i,
  },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Latin words match whole words; Chinese anywhere in the name. */
const matches = (key: string, word: string) =>
  /[㐀-鿿]/.test(word) ? key.includes(word) : new RegExp(`(^|[^a-z0-9])${escape(word)}($|[^a-z0-9])`).test(key);

/**
 * The category to pre-pick for an expense name: the one last used for the same name, else
 * the user's category whose name fits a known shop or word in it, else null. Never asks Claude.
 */
/** Why a category was suggested (C4, C5): the same name last time, or a known word in it. */
export type Suggestion = { categoryId: string; why: "history" } | { categoryId: string; why: "word"; word: string };

/** As suggestCategory, with why: the name used before, or the known word it found. */
export function suggestionFor(name: string, lastByName: ReadonlyMap<string, string>, categories: { id: string; name: string }[]): Suggestion | null {
  const key = nameKey(name);
  if (!key) return null;
  const known = new Set(categories.map((c) => c.id));
  const last = lastByName.get(key);
  if (last && known.has(last)) return { categoryId: last, why: "history" };
  for (const group of GROUPS) {
    const word = group.words.find((w) => matches(key, w));
    if (!word) continue;
    const hit = categories.find((c) => group.category.test(c.name));
    if (hit) return { categoryId: hit.id, why: "word", word };
  }
  return null;
}

export function suggestCategory(
  name: string,
  lastByName: ReadonlyMap<string, string>,
  categories: { id: string; name: string }[],
): string | null {
  return suggestionFor(name, lastByName, categories)?.categoryId ?? null;
}
