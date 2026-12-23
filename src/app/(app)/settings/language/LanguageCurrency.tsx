"use client";

import { useRouter } from "next/navigation";
import { useId, useOptimistic, useState, useTransition } from "react";
import { currencyIcon, FormError, ListCard, ListPickerSheet, PickerRow, Radio, ScreenHeader } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { CURRENCIES, CURRENCY_CODES, LOCALES, type CurrencyCode, type Locale } from "@/lib/locale";
import { LANGUAGE_SELF } from "../SettingsHome";
import { saveCurrency, saveLanguage } from "../settingsActions";

/** I2 · Language and currency: the Language card (saved on pick), Home currency (A2a's list) and the note. */
export function LanguageCurrency({ language, currency }: { language: Locale; currency: CurrencyCode }) {
  const { m } = useI18n();
  const p = m.prefs;
  const router = useRouter();
  const headingId = useId();
  const [lang, setLang] = useOptimistic(language);
  const [money, setMoney] = useOptimistic(currency);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const save = <T,>(value: T, optimistic: (v: T) => void, action: (v: T) => Promise<{ ok: true } | { error: string }>) =>
    start(async () => {
      setError(null);
      optimistic(value);
      const res = await action(value);
      if ("error" in res) setError(res.error);
      else router.refresh();
    });
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="back" title={p.languageCurrency} backHref="/settings" />
      <ListCard labelledBy={headingId}>
        <div className="flex min-h-12 items-center">
          <h2 id={headingId} className="text-heading font-semibold">
            {p.language}
          </h2>
        </div>
        <div role="radiogroup" aria-labelledby={headingId}>
          {LOCALES.map((l) => (
            <Radio key={l} look="row" name="language" value={l} label={LANGUAGE_SELF[l]} checked={lang === l} onChange={(v) => save(v, setLang, saveLanguage)} />
          ))}
        </div>
      </ListCard>
      <ListCard startsWith="row">
        <PickerRow look="grouped" icon={currencyIcon(money)} label={p.homeCurrency} value={`${CURRENCIES[money].symbol} ${p.currencyName[money]}`} onOpen={() => setPicking(true)} />
      </ListCard>
      <p className="px-1 text-caption text-muted">{p.currencyNote}</p>
      {error ? <FormError>{error}</FormError> : null}
      <ListPickerSheet<CurrencyCode>
        title={p.homeCurrency}
        subtitle={p.homeCurrencySub}
        open={picking}
        onClose={() => setPicking(false)}
        value={money}
        onChange={(v) => {
          if (v !== money) save(v, setMoney, saveCurrency);
        }}
        options={CURRENCY_CODES.map((c) => ({ value: c, name: p.currencyName[c], detail: c, mark: CURRENCIES[c].symbol }))}
      />
    </div>
  );
}

