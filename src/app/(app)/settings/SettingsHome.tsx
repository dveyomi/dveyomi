"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormError, Icon, ListCard, ListPickerSheet, ListRow, ScreenHeader, SearchField, type IconName } from "@/components/ds";
import { usePageTheme, usePhoneIsDark } from "@/components/ThemeChooser";
import { useI18n } from "@/i18n/client";
import type { PaySettings } from "@/lib/calc";
import type { CurrencyCode, Locale } from "@/lib/locale";
import { applyTheme, type Theme } from "@/lib/theme";
import { searchZones, zoneLabel } from "@/lib/zoneName";
import { signOut } from "./actions";
import { saveHomeTimezone } from "./settingsActions";
import { SignOutButton } from "./SignOutButton";

/** A language in its own words (I1's "English · £ Pound", 繁體中文 in either language). */
export const LANGUAGE_SELF: Record<Locale, string> = { "en-GB": "English", "zh-TW": "繁體中文" };

type Props = {
  pay: PaySettings;
  timezone: string;
  /** Every zone this runtime knows, for I9's search. */
  zones: readonly string[];
  language: Locale;
  currency: CurrencyCode;
  recurringCount: number;
  tripCount: number;
};

/** I1's icons: 22 in brand ink, no circle. */
function RowIcon({ name }: { name: IconName }) {
  return (
    <span className="flex shrink-0 text-accent-tint-ink">
      <Icon name={name} size="setting" />
    </span>
  );
}

/** I8: Appearance, on the list picker. A row applies at once (the page and the `theme` cookie); Done closes. */
function AppearanceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { m } = useI18n();
  const p = m.prefs;
  const theme = usePageTheme("light");
  const dark = usePhoneIsDark();
  return (
    <ListPickerSheet<Theme>
      title={p.appearance}
      subtitle={p.appearanceSub}
      open={open}
      onClose={onClose}
      value={theme}
      onChange={applyTheme}
      options={[
        { value: "system", name: p.themes.system, detail: p.themeDetail.system(dark), icon: "phone", tint: "brand" },
        { value: "light", name: p.themes.light, detail: p.themeDetail.light, icon: "sun", tint: 5 },
        { value: "dark", name: p.themes.dark, detail: p.themeDetail.dark, icon: "moon", tint: 2 },
      ]}
    />
  );
}

const FLAGS: Record<string, string> = { "Europe/London": "🇬🇧", "Asia/Taipei": "🇹🇼", "Asia/Tokyo": "🇯🇵", "Africa/Lagos": "🇳🇬", "Europe/Dublin": "🇮🇪" };
const OTHER = "__other";

/**
 * I9: Home time zone. The saved zone first, the phone's second when it differs, then Another time zone,
 * which searches by city. Done saves the zone picked; it never changes on its own.
 */
function ZoneSheet({ open, onClose, current, zones }: { open: boolean; onClose: () => void; current: string; zones: readonly string[] }) {
  const { m, locale } = useI18n();
  const p = m.prefs;
  const router = useRouter();
  const [picked, setPicked] = useState(current);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [phone] = useState(() => (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : current));
  const option = (zone: string, i: number) => {
    const l = zoneLabel(zone, locale);
    return { value: zone, name: l.name, detail: `${l.city} · ${l.offset}`, flag: FLAGS[zone] ?? "🌐", tint: i === 0 ? ("brand" as const) : (5 as const) };
  };
  const first = [current, ...(phone && phone !== current && zones.includes(phone) ? [phone] : [])];
  const found = searching ? searchZones(zones, query).filter((z) => !first.includes(z)).slice(0, 6) : [];
  const extra = picked !== OTHER && !first.includes(picked) && !found.includes(picked) ? [picked] : [];
  const options = [
    ...first.map(option),
    ...[...extra, ...found].map((z) => option(z, 1)),
    { value: OTHER, name: p.anotherZone, detail: p.searchByCity, icon: "search" as const, tint: "brand" as const },
  ];
  const close = () => {
    if (picked === current || picked === OTHER) {
      onClose();
      return;
    }
    startSaving(async () => {
      const res = await saveHomeTimezone(picked);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      router.refresh();
      onClose();
    });
  };
  return (
    <ListPickerSheet<string>
      title={p.homeZone}
      subtitle={p.homeZoneSub}
      open={open}
      onClose={close}
      value={searching && picked === current ? OTHER : picked}
      onChange={(v) => {
        setError(null);
        if (v === OTHER) setSearching(true);
        else setPicked(v);
      }}
      options={options}
      footer={
        searching || error ? (
          <div className="flex flex-col gap-2 pt-2" aria-busy={saving}>
            {searching ? <SearchField label={p.searchByCity} value={query} onChange={setQuery} /> : null}
            {searching && query.trim() && found.length === 0 ? <p className="text-caption text-muted">{p.noCity}</p> : null}
            <FormError>{error}</FormError>
          </div>
        ) : null
      }
    />
  );
}

/** I1 · Settings: three cards of rows, then Sign out. */
export function SettingsHome({ pay, timezone, zones, language, currency, recurringCount, tripCount }: Props) {
  const { m, locale } = useI18n();
  const p = m.prefs;
  const theme = usePageTheme("light");
  const [sheet, setSheet] = useState<"appearance" | "zone" | null>(null);
  const payValue = pay.schedule === "monthly_date" ? p.payValue.monthly_date(pay.startDay) : p.payValue[pay.schedule];
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="tab" title={p.title} />
      <ListCard startsWith="row">
        <ListRow icon={<RowIcon name="calendar" />} title={p.budgetDates} detail={p.budgetDatesDetail} wrapDetail value={payValue} chevron href="/settings/dates" />
        <ListRow icon={<RowIcon name="clock" />} title={p.homeZone} detail={p.homeZoneDetail} wrapDetail value={zoneLabel(timezone, locale).name} chevron onClick={() => setSheet("zone")} />
        <ListRow
          icon={<RowIcon name="globe" />}
          title={p.languageCurrency}
          detail={p.languageCurrencyDetail(LANGUAGE_SELF[language], p.shortCurrency[currency])}
          wrapDetail
          chevron
          href="/settings/language"
        />
        <ListRow icon={<RowIcon name="moon" />} title={p.appearance} detail={p.appearanceDetail} wrapDetail value={p.themes[theme]} chevron onClick={() => setSheet("appearance")} />
      </ListCard>
      <ListCard startsWith="row">
        <ListRow icon={<RowIcon name="repeat" />} title={p.recurring} detail={p.recurringDetail} wrapDetail value={recurringCount} chevron href="/expenses/recurring" />
        <ListRow icon={<RowIcon name="plane" />} title={p.trips} detail={p.tripsDetail} wrapDetail value={tripCount} chevron href="/expenses/trips" />
      </ListCard>
      <ListCard startsWith="row">
        <ListRow icon={<RowIcon name="user" />} title={p.account} detail={p.accountDetail} wrapDetail chevron href="/settings/account" />
        <ListRow icon={<RowIcon name="shield" />} title={p.privacy} detail={p.privacyDetail} wrapDetail chevron href="/settings/privacy" />
        <ListRow icon={<RowIcon name="question" />} title={p.help} detail={p.helpDetail} wrapDetail chevron href="/settings/help" />
      </ListCard>
      <form action={signOut} className="flex justify-center">
        <SignOutButton />
      </form>
      <AppearanceSheet open={sheet === "appearance"} onClose={() => setSheet(null)} />
      {sheet === "zone" ? <ZoneSheet open onClose={() => setSheet(null)} current={timezone} zones={zones} /> : null}
    </div>
  );
}
