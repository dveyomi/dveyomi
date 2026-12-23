/**
 * Flags for trips (spec 2026-12-13, step 5): picked from the trip's name — a country, a well-known
 * city, or its Chinese name — and chosen by hand from a searchable list. No match, or a name that
 * names several countries, gives null (the trip shows a plane).
 */

export type Country = { code: string; name: string; flag: string };

/** "GB" → 🇬🇧, from the two regional indicator letters. */
export function flagEmoji(code: string): string {
  return [...code.toUpperCase()].map((c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)).join("");
}

/** Countries with the words that name them: the English name first, then other names and big cities. */
const COUNTRIES: [string, string, string[]][] = [
  ["GB", "United Kingdom", ["uk", "england", "scotland", "wales", "london", "edinburgh", "manchester", "英國"]],
  ["IE", "Ireland", ["dublin", "愛爾蘭"]],
  ["FR", "France", ["paris", "nice", "lyon", "bordeaux", "法國", "巴黎"]],
  ["ES", "Spain", ["barcelona", "madrid", "seville", "ibiza", "mallorca", "tenerife", "西班牙"]],
  ["PT", "Portugal", ["lisbon", "porto", "algarve", "madeira", "葡萄牙"]],
  ["IT", "Italy", ["rome", "milan", "venice", "florence", "naples", "sicily", "義大利", "意大利"]],
  ["DE", "Germany", ["berlin", "munich", "hamburg", "frankfurt", "德國"]],
  ["NL", "Netherlands", ["amsterdam", "holland", "rotterdam", "荷蘭"]],
  ["BE", "Belgium", ["brussels", "bruges", "比利時"]],
  ["LU", "Luxembourg", ["盧森堡"]],
  ["CH", "Switzerland", ["zurich", "geneva", "瑞士"]],
  ["AT", "Austria", ["vienna", "salzburg", "奧地利"]],
  ["GR", "Greece", ["athens", "santorini", "crete", "mykonos", "希臘"]],
  ["HR", "Croatia", ["dubrovnik", "split", "克羅埃西亞"]],
  ["CZ", "Czechia", ["czech republic", "prague", "捷克"]],
  ["PL", "Poland", ["krakow", "warsaw", "波蘭"]],
  ["HU", "Hungary", ["budapest", "匈牙利"]],
  ["DK", "Denmark", ["copenhagen", "丹麥"]],
  ["SE", "Sweden", ["stockholm", "瑞典"]],
  ["NO", "Norway", ["oslo", "挪威"]],
  ["FI", "Finland", ["helsinki", "芬蘭"]],
  ["IS", "Iceland", ["reykjavik", "冰島"]],
  ["TR", "Türkiye", ["turkey", "istanbul", "antalya", "土耳其"]],
  ["MA", "Morocco", ["marrakech", "摩洛哥"]],
  ["EG", "Egypt", ["cairo", "埃及"]],
  ["ZA", "South Africa", ["cape town", "南非"]],
  ["KE", "Kenya", ["nairobi", "肯亞"]],
  ["NG", "Nigeria", ["lagos", "abuja", "奈及利亞"]],
  ["GH", "Ghana", ["accra", "迦納"]],
  ["AE", "United Arab Emirates", ["uae", "dubai", "abu dhabi", "杜拜"]],
  ["IN", "India", ["delhi", "mumbai", "goa", "印度"]],
  ["LK", "Sri Lanka", ["colombo", "斯里蘭卡"]],
  ["MV", "Maldives", ["馬爾地夫"]],
  ["TH", "Thailand", ["bangkok", "chiang mai", "phuket", "pai", "泰國", "曼谷", "清邁"]],
  ["VN", "Vietnam", ["hanoi", "ho chi minh", "saigon", "越南"]],
  ["KH", "Cambodia", ["siem reap", "柬埔寨"]],
  ["MY", "Malaysia", ["kuala lumpur", "penang", "馬來西亞"]],
  ["SG", "Singapore", ["新加坡"]],
  ["ID", "Indonesia", ["bali", "jakarta", "印尼", "峇里島"]],
  ["PH", "Philippines", ["manila", "菲律賓"]],
  ["TW", "Taiwan", ["taipei", "kaohsiung", "taichung", "tainan", "台灣", "臺灣", "台北", "臺北"]],
  ["HK", "Hong Kong", ["香港"]],
  ["MO", "Macao", ["macau", "澳門"]],
  ["CN", "China", ["beijing", "shanghai", "中國"]],
  ["JP", "Japan", ["tokyo", "kyoto", "osaka", "hokkaido", "日本", "東京", "京都", "大阪"]],
  ["KR", "South Korea", ["korea", "seoul", "busan", "韓國", "首爾"]],
  ["AU", "Australia", ["sydney", "melbourne", "澳洲"]],
  ["NZ", "New Zealand", ["auckland", "queenstown", "紐西蘭"]],
  ["US", "United States", ["usa", "america", "new york", "los angeles", "san francisco", "miami", "las vegas", "美國", "紐約"]],
  ["CA", "Canada", ["toronto", "vancouver", "montreal", "加拿大"]],
  ["MX", "Mexico", ["cancun", "mexico city", "墨西哥"]],
  ["BR", "Brazil", ["rio", "sao paulo", "巴西"]],
  ["AR", "Argentina", ["buenos aires", "阿根廷"]],
  ["PE", "Peru", ["lima", "cusco", "祕魯"]],
  ["JM", "Jamaica", ["kingston", "牙買加"]],
];

const LIST: Country[] = COUNTRIES.map(([code, name]) => ({ code, name, flag: flagEmoji(code) })).sort((a, b) => a.name.localeCompare(b.name));

const hasHan = (w: string) => /\p{Script=Han}/u.test(w);
/** A Latin word matches as a whole word; Chinese matches anywhere in the name. */
const mentions = (text: string, word: string) =>
  hasHan(word) ? text.includes(word) : new RegExp(`(^|[^\\p{L}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}])`, "u").test(text);

/** The flag for a trip named `name`, or null (no match, or more than one country). */
export function flagFor(name: string): string | null {
  const text = name.toLowerCase();
  if (!text.trim()) return null;
  const hits = COUNTRIES.filter(([, country, words]) => [country.toLowerCase(), ...words].some((w) => mentions(text, w)));
  return hits.length === 1 ? flagEmoji(hits[0][0]) : null;
}

/** Countries for the flag picker, by name; everything for an empty search. */
export function searchFlags(query: string): (Country & { match?: string })[] {
  const q = query.trim().toLowerCase();
  if (!q) return LIST;
  return LIST.flatMap((c) => {
    if (c.name.toLowerCase().includes(q)) return [c];
    const word = COUNTRIES.find(([code]) => code === c.code)![2].find((w) => w.includes(q));
    // A city found it ("Lis" → Portugal, Lisbon): say which, in title case (H1-5).
    return word ? [{ ...c, match: word.replace(/(^|\s)\p{L}/gu, (ch) => ch.toUpperCase()) }] : [];
  });
}
