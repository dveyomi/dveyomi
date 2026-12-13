"use client";

import { useI18n } from "@/i18n/client";
import { useState, useTransition } from "react";
import { readVoiceAction, saveVoiceEntriesAction } from "@/app/(app)/expenses/actions";
import { BottomSheet, Button, Checkbox, DateRow, Notice, ScreenHeader, Select, TextField } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import type { IsoDate } from "@/lib/calc";
import { expenseDateRange, isIsoDate } from "@/lib/validation/expense";
import { formatLocal } from "@/lib/cashCurrency";
import type { VoiceEntry as Entry } from "@/lib/voice/entries";

type VoiceEntryProps = {
  categories: { id: string; name: string; kind: "need" | "want" }[];
  /** Currencies the user holds cash in. */
  cashCurrencies: string[];
  /** False until ANTHROPIC_API_KEY is set on the server. */
  enabled: boolean;
  today: IsoDate;
};

type Row = Entry & { key: number; included: boolean };

/**
 * Add by voice (§5.7): say or type several purchases (the keyboard's mic does
 * the listening), Claude turns them into expenses, and you check the list
 * before saving them all at once. Local-currency amounts are cash.
 */
export function VoiceEntry({ categories, cashCurrencies, enabled, today }: VoiceEntryProps) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const v = m.voice;
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(enabled ? null : v.notSetUp);
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();
  /** The row being changed in the sheet. */
  const [editing, setEditing] = useState<number | null>(null);

  function read() {
    startReading(async () => {
      const result = await readVoiceAction(text);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setError(null);
      setRows(result.entries.map((e, key) => ({ ...e, key, included: true })));
    });
  }

  const included = (rows ?? []).filter((r) => r.included);
  const money = (r: Pick<Entry, "amount" | "currency" | "paidWith">) =>
    r.paidWith === "card" ? fmt.money(r.amount) : formatLocal(r.amount, r.currency, i18n.locale);
  const totals = new Map<string, Row>();
  for (const r of included) {
    const t = totals.get(r.currency);
    totals.set(r.currency, t ? { ...t, amount: t.amount + r.amount } : r);
  }

  function update(key: number, patch: Partial<Row>) {
    setRows((rs) => (rs ?? []).map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function save() {
    const entries = included.map((r): Entry => ({ name: r.name, paidWith: r.paidWith, currency: r.currency, amount: r.amount, categoryId: r.categoryId, date: r.date }));
    startSaving(async () => {
      const result = await saveVoiceEntriesAction(entries);
      if (!result) return;
      if (!("index" in result)) return setError(result.error);
      const failed = entries[result.index];
      setError(`${v.entryFailed(failed.name, result.error)}${result.saved > 0 ? ` ${v.savedSome(result.saved)}` : ""}`);
    });
  }

  const byKind = (kind: "need" | "want") => categories.filter((c) => c.kind === kind).map((c) => ({ value: c.id, label: c.name }));
  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? v.chooseCategory;
  const editingRow = rows?.find((r) => r.key === editing) ?? null;
  const ways = [...new Set(included.map((r) => (r.paidWith === "cash" ? v.cash : v.card)))];
  const dates = [...new Set((rows ?? []).map((r) => r.date))];
  const oneDate = dates.length === 1 ? dates[0] : null;
  const datesShown = oneDate ? fmt.dateLabel(oneDate, today) : v.datesCount(dates.length);
  const subtitle = [datesShown, ...ways].join(" · ");
  const range = { min: expenseDateRange(today).min, max: today };
  const setAllDates = (date: string) => isIsoDate(date) && setRows((rs) => (rs ?? []).map((r) => ({ ...r, date })));

  const alert = error ? (
    <div role="alert">
      <Notice tone={enabled ? "danger" : "warning"}>{error}</Notice>
    </div>
  ) : null;

  if (rows === null)
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader kind="back" title={v.title} closeHref="/expenses" closeLabel={m.common.back} />
        <p className="text-body text-muted">{v.intro}</p>
        {alert}
        <TextField
          label={v.label}
          multiline
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={v.placeholder}
          hint={v.hint}
          autoFocus
        />
        <ul className="flex flex-wrap gap-2">
          {[v.assumeToday, ...(cashCurrencies.length > 0 ? [v.assumeCash(cashCurrencies.join(", "))] : []), v.assumeHome(fmt.currency)].map((a) => (
            <li key={a} className="rounded-pill bg-card-raised px-3 py-1.5 text-caption text-text">
              {a}
            </li>
          ))}
        </ul>
        <Button variant="primary" size="lg" fullWidth disabled={!enabled || reading || !text.trim()} onClick={read}>
          {reading ? v.reading : v.read}
        </Button>
      </div>
    );

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ScreenHeader
        kind="back"
        title={v.checkTitle(rows.length)}
        subtitle={subtitle}
        closeLabel={v.startAgain}
        onClose={() => {
          setRows(null);
          setError(null);
        }}
      />
      {alert}
      <div className="flex flex-col rounded-lg bg-card px-4 py-3">
        <span className="text-caption text-muted">{v.totalLabel}</span>
        <span className="text-title font-bold tabular-nums text-text">{[...totals.values()].map(money).join(" + ") || fmt.money(0)}</span>
      </div>
      <DateRow label={v.dateForAll} shown={datesShown} value={oneDate ?? ""} onChange={setAllDates} {...range} />
      <ul aria-label={v.check} className="flex flex-col rounded-lg bg-card px-3">
        {rows.map((r, i) => {
          const noCash = r.paidWith === "cash" && !cashCurrencies.includes(r.currency);
          return (
            <li key={r.key} className={`flex min-h-16 items-center gap-2 ${i > 0 ? "border-t border-border" : ""} ${r.included ? "" : "opacity-60"}`}>
              <span className="shrink-0">
                <Checkbox checked={r.included} onChange={(on) => update(r.key, { included: on })}>
                  <span className="sr-only">{v.include(r.name)}</span>
                </Checkbox>
              </span>
              <button
                type="button"
                onClick={() => setEditing(r.key)}
                className={`flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-sm py-2 text-left ${focusRing}`}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-row font-semibold text-text">{r.name}</span>
                  <span className={`truncate text-caption ${noCash ? "text-danger-fg" : "text-muted"}`}>
                    {noCash
                      ? v.noCashFor(r.currency)
                      : [categoryName(r.categoryId), r.paidWith === "cash" ? v.cash : v.card, ...(oneDate ? [] : [fmt.dateLabel(r.date, today)])].join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-row font-bold tabular-nums text-text">{money(r)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-center text-caption text-muted">{v.tapToEdit}</p>
      <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-1 border-t border-border bg-bg px-4 pt-3 pb-4">
        <Button variant="primary" size="lg" fullWidth disabled={saving || included.length === 0} onClick={save}>
          {saving ? v.saving : v.save(included.length)}
        </Button>
        {text.trim() ? <p className="truncate text-center text-caption text-muted">{v.youSaid(text.trim())}</p> : null}
      </div>

      <BottomSheet open={editingRow !== null} onClose={() => setEditing(null)} title={v.editTitle}>
        {editingRow ? (
          <div className="flex flex-col gap-4">
            <TextField label={v.name} value={editingRow.name} onChange={(e) => update(editingRow.key, { name: e.target.value })} autoComplete="off" />
            <Select
              label={v.category}
              value={editingRow.categoryId ?? ""}
              onChange={(e) => update(editingRow.key, { categoryId: e.target.value || null })}
              placeholder={v.chooseCategory}
              groups={[
                { label: m.expenseForm.needs, options: byKind("need") },
                { label: m.expenseForm.wants, options: byKind("want") },
              ]}
              options={[]}
            />
            <DateRow
              label={v.date}
              shown={fmt.dateLabel(editingRow.date, today)}
              value={editingRow.date}
              onChange={(date) => isIsoDate(date) && update(editingRow.key, { date })}
              {...range}
            />
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
