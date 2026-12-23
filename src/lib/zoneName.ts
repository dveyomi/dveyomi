import type { Locale } from "./locale";

/**
 * What a home time zone is called in Settings (I1's "UK time") and its picker (I9: "UK time · London · GMT
 * now"). A zone that is a country's own is named by the country, any other by its city. The offset says
 * "now" when it changes in summer, so "GMT" isn't read as all year.
 */
export type ZoneLabel = { name: string; city: string; offset: string };

/** Zones named by their country, with the city in each language. */
const COUNTRIES: Record<string, { en: string; zh: string; cityZh: string }> = {
  "Europe/London": { en: "UK", zh: "英國", cityZh: "倫敦" },
  "Asia/Taipei": { en: "Taiwan", zh: "台灣", cityZh: "台北" },
  "Asia/Tokyo": { en: "Japan", zh: "日本", cityZh: "東京" },
  "Africa/Lagos": { en: "Nigeria", zh: "奈及利亞", cityZh: "拉哥斯" },
  "Europe/Dublin": { en: "Ireland", zh: "愛爾蘭", cityZh: "都柏林" },
  "Asia/Hong_Kong": { en: "Hong Kong", zh: "香港", cityZh: "香港" },
  "Asia/Singapore": { en: "Singapore", zh: "新加坡", cityZh: "新加坡" },
};

/** The city part of an IANA name: "America/Argentina/Buenos_Aires" → "Buenos Aires". */
function cityOf(zone: string): string {
  return (zone.split("/").at(-1) ?? zone).replaceAll("_", " ");
}

/** "GMT+8", "GMT", "GMT-3" at `at`. */
function offsetAt(zone: string, at: Date): string {
  const part = new Intl.DateTimeFormat("en-GB", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName");
  return (part?.value ?? "GMT").replace(/^GMT[+-]0$/, "GMT");
}

/** Whether the zone's offset changes during the year (summer time). */
function changes(zone: string, at: Date): boolean {
  const y = at.getUTCFullYear();
  return offsetAt(zone, new Date(Date.UTC(y, 0, 1))) !== offsetAt(zone, new Date(Date.UTC(y, 6, 1)));
}

export function zoneLabel(zone: string, locale: Locale, at: Date = new Date()): ZoneLabel {
  const zh = locale === "zh-TW";
  const country = COUNTRIES[zone];
  const city = country && zh ? country.cityZh : cityOf(zone);
  const place = country ? (zh ? country.zh : country.en) : city;
  const offset = offsetAt(zone, at);
  const moving = changes(zone, at);
  return {
    name: zh ? `${place}時間` : `${place} time`,
    city,
    offset: moving ? (zh ? `目前 ${offset}` : `${offset} now`) : offset,
  };
}

/** I9's search by city: zones whose city or country contains `query` (case and underscores ignored). */
export function searchZones(zones: readonly string[], query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return zones.filter((z) => {
    const c = COUNTRIES[z];
    return [z.replaceAll("_", " "), c?.en ?? "", c?.zh ?? "", c?.cityZh ?? ""].some((s) => s.toLowerCase().includes(q));
  });
}
