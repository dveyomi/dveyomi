"use client";

import { useI18n } from "@/i18n/client";
import { useState, useTransition } from "react";
import { readVoiceAction, saveVoiceEntriesAction } from "@/app/(app)/expenses/actions";
import { Badge, Button, Card, Checkbox, Notice, Select, TextField } from "@/components/ui";
import { formatLocal } from "@/lib/cashCurrency";
import type { VoiceEntry as Entry } from "@/lib/voice/entries";

type VoiceEntryProps = {
  categories: { id: string; name: string; kind: "need" | "want" }[];
  /** Currencies the user holds cash in. */
  cashCurrencies: string[];
  /** False until ANTHROPIC_API_KEY is set on the server. */
  enabled: boolean;
};

type Row = Entry & { key: number; included: boolean };

/**
 * Add by voice (§5.7): say or type several purchases (the keyboard's mic does
 * the listening), Claude turns them into expenses, and you check the list
 * before saving them all at once. Local-currency amounts are cash.
 */
export function VoiceEntry({ categories, cashCurrencies, enabled }: VoiceEntryProps) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const v = m.voice;
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(enabled ? null : v.notSetUp);
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();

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

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <div role="alert">
          <Notice tone={enabled ? "danger" : "warning"}>{error}</Notice>
        </div>
      ) : null}

      {rows === null ? (
        <Card className="flex flex-col gap-4">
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
          <Button variant="primary" fullWidth disabled={!enabled || reading || !text.trim()} onClick={read}>
            {reading ? v.reading : v.read}
          </Button>
        </Card>
      ) : (
        <>
          <p className="text-caption font-semibold text-muted">{v.found(rows.length)}</p>
          <ul aria-label={v.check} className="flex flex-col gap-3">
            {rows.map((r) => (
              <li key={r.key}>
                <Card className={`flex flex-col gap-3 ${r.included ? "" : "opacity-60"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <Checkbox checked={r.included} onChange={(on) => update(r.key, { included: on })}>
                      <span className="sr-only">{v.include(r.name)}</span>
                      <span aria-hidden="true" className="text-title font-semibold text-text">
                        {money(r)}
                      </span>
                    </Checkbox>
                    <Badge tone={r.paidWith === "cash" ? "warning" : "neutral"}>{r.paidWith === "cash" ? v.cash : v.card}</Badge>
                  </div>
                  {r.paidWith === "cash" && !cashCurrencies.includes(r.currency) ? (
                    <p className="text-caption text-danger-fg">{v.noCashFor(r.currency)}</p>
                  ) : null}
                  <TextField label={v.name} value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} autoComplete="off" />
                  <Select
                    label={v.category}
                    value={r.categoryId ?? ""}
                    onChange={(e) => update(r.key, { categoryId: e.target.value || null })}
                    placeholder={v.chooseCategory}
                    groups={[
                      { label: m.expenseForm.needs, options: byKind("need") },
                      { label: m.expenseForm.wants, options: byKind("want") },
                    ]}
                    options={[]}
                  />
                </Card>
              </li>
            ))}
          </ul>
          <Card className="sticky bottom-4 flex flex-col gap-3 shadow-float">
            <p className="text-body font-semibold text-text">{v.total([...totals.values()].map(money).join(" + ") || fmt.money(0))}</p>
            <Button variant="primary" fullWidth disabled={saving || included.length === 0} onClick={save}>
              {saving ? v.saving : v.save(included.length)}
            </Button>
            <Button
              variant="ghost"
              fullWidth
              onClick={() => {
                setRows(null);
                setError(null);
              }}
            >
              {v.startAgain}
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
