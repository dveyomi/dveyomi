"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState, useTransition } from "react";
import { readVoiceAction, removeExpenseAction, saveVoiceEntriesAction } from "@/app/(app)/expenses/actions";
import {
  BottomSheet,
  Button,
  Checkbox,
  Chip,
  DatePickerSheet,
  FormError,
  Icon,
  IconCircle,
  ListCard,
  PickerRow,
  ProgressBar,
  ScreenHeader,
  SummaryCard,
  TextArea,
  TextInput,
  Tip,
  TripTag,
} from "@/components/ds";
import { CategoryChoice } from "./CategoryChoice";
import { addDays, allocateCash, type CashSource, type IsoDate } from "@/lib/calc";
import { formatLocal, localToInputText, parseLocal, symbolOf } from "@/lib/cashCurrency";
import { expenseDateRange, isIsoDate } from "@/lib/validation/expense";
import type { VoiceEntry as Entry } from "@/lib/voice/entries";
import { CategoryLooksProvider } from "./CategoryLooks";
import { useMarkSaved } from "./FreshAfterSave";

type Category = { id: string; name: string; kind: "need" | "want"; icon?: string | null; colour?: string | null };
type Trip = { id: string; name: string; flag: string | null; startDate: IsoDate; endDate: IsoDate };

type VoiceEntryProps = {
  categories: Category[];
  /** The cash that can pay, by currency, oldest first: prices each cash row in pounds (R1). */
  cashSources: Record<string, CashSource[]>;
  /** The user's trips: a row dated in one is tagged Trip or At home (R26). */
  trips: Trip[];
  /** False until ANTHROPIC_API_KEY is set on the server. */
  enabled: boolean;
  today: IsoDate;
  /** The budget the entries count in, for "From this budget 24 Nov – 23 Dec" (C13). */
  period: { start: IsoDate; end: IsoDate } | null;
  /** This budget's expenses per category: the fix sheet's pills after the row's own (C14). */
  usage?: Record<string, number>;
};

/** One row on the check screen: where it counts, and whether it is ticked. */
type VoiceRow = Entry & { key: number; included: boolean; place: "trip" | "home" };
/** Kept for Undo on the saved toast (B1s, H3-11s): the rows, what was said and the new expenses' ids. */
export const VOICE_LAST = "voice-last";

type Stage = "say" | "reading" | "nothing" | "check";
/** How many category pills the fix sheet shows before More… (R43). */
const PILLS = 4;

const tripOn = (trips: Trip[], date: IsoDate) => trips.find((t) => t.startDate <= date && date <= t.endDate) ?? null;

/**
 * Add by voice (C11–C14, C17; on a trip CT11–CT14): say or type several purchases (the keyboard's mic does
 * the listening), Claude reads them while the steps show, then you check the rows (each tagged Trip or At
 * home on a trip's dates) and save them all. Saving lands on Expenses, or the trip's Expenses tab, with
 * the saved toast; its Undo comes back here (R47–R51).
 */
export function VoiceEntry(props: VoiceEntryProps) {
  return (
    <CategoryLooksProvider categories={props.categories}>
      <Voice {...props} />
    </CategoryLooksProvider>
  );
}

function Voice({ categories, cashSources, trips, enabled, today, period, usage = {} }: VoiceEntryProps) {
  const i18n = useI18n();
  const { m, fmt, locale } = i18n;
  const v = m.voice;
  const router = useRouter();
  const markSaved = useMarkSaved();
  const [text, setText] = useState("");
  const [stage, setStage] = useState<Stage>("say");
  const [rows, setRows] = useState<VoiceRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();
  /** The row being fixed in the sheet (C14), or "all" for Date for all. */
  const [editing, setEditing] = useState<number | null>(null);
  const [datingAll, setDatingAll] = useState(false);

  /**
   * The saved toast's Undo, removing what it saved here (C13): what is still to remove, out of how many, and
   * why the last try stopped. Save waits until every one is gone, so saving again can't make a second copy.
   */
  const [undoing, setUndoing] = useState<{ ids: string[]; total: number; error: string | null } | null>(null);
  const [, startUndo] = useTransition();
  const failedDelete = m.actions.failed(m.actions.what.deleteExpense);

  // Stops at the first delete that fails and keeps the rest for Try again; one already deleted elsewhere
  // is as good as removed. A failure is said here, in red (R131: never in a toast; David, 22 Dec).
  const removeSaved = useCallback((ids: string[], total: number) => {
    setUndoing({ ids, total, error: null });
    startUndo(async () => {
      for (const [i, id] of ids.entries()) {
        // A delete that can't reach the server is said the same way, so Save never stays off.
        const { error, gone } = await removeExpenseAction(id).catch(() => ({ error: failedDelete, gone: false }));
        if (error && !gone) return setUndoing({ ids: ids.slice(i), total, error });
      }
      try {
        const last = JSON.parse(window.sessionStorage.getItem(VOICE_LAST) ?? "null") as Record<string, unknown> | null;
        window.sessionStorage.setItem(VOICE_LAST, JSON.stringify({ ...last, ids: [], undo: false }));
      } catch {
        // Nothing left to remove either way.
      }
      setUndoing(null);
    });
  }, [failedDelete]);

  // Back from the saved toast's Undo: the rows it saved, ready to check again, once they are removed.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("again")) return;
    try {
      const last = JSON.parse(window.sessionStorage.getItem(VOICE_LAST) ?? "null") as { text?: string; rows?: VoiceRow[]; ids?: unknown; undo?: boolean } | null;
      if (last?.rows?.length) {
        // Read once from this browser's storage, which the server can't see.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRows(last.rows);
        setText(last.text ?? "");
        setStage("check");
        const ids = Array.isArray(last.ids) ? last.ids.filter((id): id is string => typeof id === "string") : [];
        if (last.undo && ids.length > 0) removeSaved(ids, ids.length);
      }
    } catch {
      // Nothing kept: start from the first screen.
    }
  }, [removeSaved]);

  /** Where a row counts on a date: cash is always the trip's; a £ row is the trip's on its days, unless it's a bill at home. */
  const placeOn = (e: Pick<VoiceRow, "paidWith" | "atHome">, date: string): VoiceRow["place"] =>
    e.paidWith === "cash" || (tripOn(trips, date) && !e.atHome) ? "trip" : "home";

  const todayTrip = tripOn(trips, today);
  const localCurrency = Object.keys(cashSources)[0] ?? null;
  const yesterday = addDays(today, -1);

  function read() {
    setError(null);
    setStage("reading");
    startReading(async () => {
      const result = await readVoiceAction(text);
      if ("error" in result) {
        setError(result.error);
        return setStage("say");
      }
      if (result.entries.length === 0) return setStage("nothing");
      setRows(result.entries.map((e, key) => ({ ...e, key, included: true, place: placeOn(e, e.date) })));
      setStage("check");
    });
  }

  const included = rows.filter((r) => r.included);
  const prices = priceRows(rows, cashSources);
  const homeOf = (r: VoiceRow) => (r.paidWith === "card" ? r.amount : (prices.get(r.key) ?? null));
  const totalPence = included.reduce((sum, r) => sum + (homeOf(r) ?? 0), 0);
  const dates = [...new Set(rows.map((r) => r.date))];
  const oneDate = dates.length === 1 ? dates[0] : null;
  const dayWord = oneDate ? (oneDate === today ? m.dates.today : oneDate === yesterday ? m.dates.yesterday : fmt.shortDate(oneDate)) : v.datesCount(dates.length);
  const rowTrip = oneDate ? tripOn(trips, oneDate) : (rows.map((r) => tripOn(trips, r.date)).find(Boolean) ?? null);
  const ways = [...new Set(included.map((r) => (r.paidWith === "cash" ? v.cash : v.card)))];
  const subtitle = [dayWord, ...(rowTrip ? [v.duringTrip(rowTrip.name)] : ways)].join(" · ");
  const toTrip = included.filter((r) => r.place === "trip" && (r.paidWith === "cash" || tripOn(trips, r.date))).length;
  const anyTagged = rows.some((r) => r.paidWith === "cash" || tripOn(trips, r.date));
  const range = { min: expenseDateRange(today).min, max: today };
  const money = (r: VoiceRow) => (r.paidWith === "card" ? fmt.money(r.amount) : formatLocal(r.amount, r.currency, locale));
  const cashLines = cashSummary(included, prices, cashSources);

  function update(key: number, patch: Partial<VoiceRow>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function save() {
    const chosen = included;
    const entries = chosen.map(({ name, paidWith, currency, amount, categoryId, date, place }) => ({ name, paidWith, currency, amount, categoryId, date, place }));
    startSaving(async () => {
      const result = await saveVoiceEntriesAction(entries);
      if ("ids" in result) {
        try {
          window.sessionStorage.setItem(VOICE_LAST, JSON.stringify({ ids: result.ids, text, rows }));
        } catch {
          // Not kept: drop the last batch's rows too, or the toast's Undo would remove those instead.
          try {
            window.sessionStorage.removeItem(VOICE_LAST);
          } catch {} // Storage is off altogether, so the toast can't read the old batch either.
        }
        markSaved();
        const query = new URLSearchParams({ saved: String(chosen.length), total: String(totalPence) });
        if (oneDate) query.set("on", oneDate);
        if (result.tripId) {
          query.set("toTrip", String(toTrip));
          query.set("toBudget", String(chosen.length - toTrip));
          return router.push(`/expenses/trips/${result.tripId}?view=expenses&${query}`);
        }
        return router.push(`/expenses?${query}`);
      }
      if (!("index" in result)) return setError(result.error);
      // The ones before it are saved: they leave the list, so saving again can't add them twice.
      setRows((rs) => rs.filter((r) => !chosen.slice(0, result.saved).includes(r)));
      setError(`${v.entryFailed(chosen[result.index].name, result.error)}${result.saved > 0 ? ` ${v.savedSome(result.saved)}` : ""}`);
    });
  }

  if (stage === "say")
    return (
      <div className="flex flex-1 flex-col gap-4">
        <ScreenHeader kind="back" title={v.title} backHref="/expenses" />
        <p className="text-row text-muted">{v.intro}</p>
        {enabled ? null : <Tip tone="amber">{v.notSetUp}</Tip>}
        <TextArea label={v.label} value={text} onChange={setText} placeholder={v.placeholder} autoFocus maxLength={2000} />
        <div className="-mt-1 flex flex-wrap gap-2">
          <Chip size="read" tone="neutral">
            {v.todayUnless}
          </Chip>
          {todayTrip ? (
            <Chip size="read" tone="neutral">
              {v.tripChip(todayTrip.name)}
            </Chip>
          ) : null}
          {todayTrip && localCurrency ? (
            <Chip size="read" tone="neutral">
              {v.cashMeans(symbolOf(localCurrency, locale))}
            </Chip>
          ) : (
            <Chip size="read" tone="neutral">
              {v.cardUnless}
            </Chip>
          )}
        </div>
        <FormError>{error}</FormError>
        <Button size="bottom" variant="primary" disabled={!enabled || reading || !text.trim()} onClick={read}>
          {v.read}
        </Button>
      </div>
    );

  if (stage === "reading") {
    const said = text.trim();
    const local = localCurrency && /taiwan|nt\$|台幣|新台幣|yen|¥|日圓/i.test(said) ? symbolOf(localCurrency, locale) : null;
    const steps = [
      v.stepReading,
      ...(/\byesterday\b|昨天/i.test(said) ? [v.stepYesterday(fmt.shortDate(yesterday))] : []),
      local ? v.stepLocalCash(local) : v.stepNoCurrency,
    ];
    return (
      <div className="flex flex-1 flex-col gap-4">
        <ScreenHeader kind="back" title={v.title} backHref="/expenses" />
        <ListCard startsWith="row">
          <p className="py-3 text-row text-muted">{said}</p>
        </ListCard>
        <ListCard startsWith="row">
          <div aria-live="polite" aria-busy="true" className="flex flex-col gap-3 py-3">
            <div className="flex items-center gap-3">
              <IconCircle icon="loader" tone="working" />
              <h2 className="text-heading font-semibold">{v.sorting}</h2>
            </div>
            <ProgressBar valuePercent={(steps.length / (steps.length + 1)) * 100} size="row" />
            <ul className="flex flex-col gap-2 text-row">
              {steps.map((s) => (
                <li key={s} className="flex items-start gap-2">
                  <span className="pt-0.5 text-positive-fg">
                    <Icon name="check" size="sm" />
                  </span>
                  {s}
                </li>
              ))}
              <li className="flex items-start gap-2 text-muted">
                <span aria-hidden="true" className="mt-1 size-3.5 shrink-0 rounded-pill border border-border-field" />
                {v.stepMatching}
              </li>
            </ul>
          </div>
        </ListCard>
        <p className="text-caption text-muted">{v.privacy}</p>
      </div>
    );
  }

  if (stage === "nothing")
    return (
      <div className="flex flex-1 flex-col gap-4">
        <ScreenHeader kind="back" title={v.title} backHref="/expenses" />
        <ListCard startsWith="row">
          <div className="flex flex-col gap-2 py-3">
            <span className="text-caption text-muted">{v.whatYouSaid}</span>
            <p className="text-row text-text">{`“${text.trim()}”`}</p>
          </div>
        </ListCard>
        <Tip tone="amber">
          <strong className="block font-semibold">{v.nothingTitle}</strong>
          {v.nothingBody}
        </Tip>
        <div className="mt-auto flex gap-2 pt-4 pb-4">
          <Button size="bottom" variant="tonal" href="/expenses/new" className="flex-1">
            {v.manually}
          </Button>
          <Button size="bottom" variant="primary" className="flex-1" onClick={() => setStage("say")}>
            {v.tryAgain}
          </Button>
        </div>
      </div>
    );

  const editingRow = rows.find((r) => r.key === editing) ?? null;
  const flag = rowTrip?.flag ?? "";
  const foreign = [...new Set(included.filter((r) => r.paidWith === "cash").map((r) => symbolOf(r.currency, locale)))];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ScreenHeader kind="back" title={v.checkTitle(rows.length)} subtitle={subtitle} onBack={() => setStage("say")} />
      <FormError>{error}</FormError>
      {undoing?.error ? (
        <div className="flex flex-col items-start gap-2">
          <FormError>
            {undoing.error} {v.undoLeft(undoing.total - undoing.ids.length, undoing.total)}
          </FormError>
          <Button size="card" variant="tonal" onClick={() => removeSaved(undoing.ids, undoing.total)}>
            {v.tryAgain}
          </Button>
        </div>
      ) : null}
      <SummaryCard
        label={v.totalLabel}
        amountPence={totalPence}
        amountSize="figure"
        status={
          <p className="text-right text-caption text-muted">
            {rowTrip ? (
              <>
                <span className="block">{v.toTripCount(toTrip, rowTrip.name)}</span>
                <span className="block">{v.staysInBudget(included.length - toTrip)}</span>
              </>
            ) : period ? (
              <>
                <span className="block">{v.fromBudget}</span>
                <span className="block">{fmt.periodRange(period.start, period.end)}</span>
              </>
            ) : null}
          </p>
        }
      >
        {cashLines.map((c) => (
          <p key={c.currency} className="border-t border-border-line pt-3 text-caption text-muted">
            {v.cashLine(formatLocal(c.local, c.currency, locale), fmt.money(c.home), fmt.money(c.leftAfter))}
          </p>
        ))}
      </SummaryCard>
      <PickerRow icon="calendar" label={v.dateForAll} value={oneDate ? fmt.dateLabel(oneDate, today) : v.datesCount(dates.length)} onOpen={() => setDatingAll(true)} />
      <ListCard startsWith="row">
        <ul aria-label={v.check} className="flex flex-col">
          {rows.map((r) => {
            const pence = homeOf(r);
            const trip = tripOn(trips, r.date);
            const category = categories.find((c) => c.id === r.categoryId)?.name ?? v.chooseCategory;
            const left = cashLeft(cashSources[r.currency] ?? [], rows, prices, r);
            const line = pence === null
              ? left > 0
                ? v.cashShort(formatLocal(left, r.currency, locale))
                : v.noCashFor(r.currency)
              : r.heard
                ? v.heardLine(r.heard)
                : [
                    category,
                    ...(trip && r.paidWith === "card" ? [v.cardWord] : []),
                    ...(r.atHome ? [v.billAtHome] : []),
                    ...(r.correctedFrom ? [v.corrected(r.correctedFrom, r.paidWith === "card" ? fmt.money(r.amount).replace(/^[^\d]+/, "") : localToInputText(r.amount, r.currency))] : []),
                    ...(oneDate ? [] : [fmt.dateLabel(r.date, today)]),
                  ].join(" · ");
            return (
              <li key={r.key} className={`flex min-h-row items-center gap-3 border-b border-border py-2 last:border-b-0 ${r.included ? "" : "opacity-45"}`}>
                <Checkbox label={v.include(r.name)} hideLabel checked={r.included} onChange={(on) => update(r.key, { included: on })} />
                <button type="button" onClick={() => setEditing(r.key)} className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="truncate text-row font-semibold text-text">{r.heard ? `${r.name}?` : r.name}</span>
                  <span className={`text-caption ${pence === null ? "text-danger-fg" : r.heard ? "text-warning-fg" : "text-muted"}`}>{line}</span>
                </button>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-row font-semibold text-text tabular-nums">{pence === null ? money(r) : fmt.money(pence)}</span>
                  {r.paidWith === "cash" ? (
                    <TripTag where="trip" flag={trip?.flag ?? rowTrip?.flag ?? undefined} foreignAmount={money(r)} />
                  ) : trip ? (
                    <TripTag where={r.place} flag={trip.flag ?? undefined} onToggle={() => update(r.key, { place: r.place === "trip" ? "home" : "trip" })} />
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      </ListCard>
      <p className="text-center text-caption text-muted">{anyTagged ? v.tapRowsTrip(flag) : v.tapRows}</p>
      <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t border-border bg-bg px-4 pt-3 pb-4">
        <Button size="bottom" variant="primary" disabled={saving || included.length === 0 || undoing !== null} onClick={save}>
          {saving ? v.saving : v.save(included.length)}
        </Button>
        {foreign.length > 0 && rowTrip ? (
          <p className="text-center text-caption text-muted">{v.alwaysTrip(foreign.join(", "))}</p>
        ) : text.trim() ? (
          <p className="truncate text-center text-caption text-muted">{v.youSaid(text.trim())}</p>
        ) : null}
      </div>

      <DatePickerSheet
        title={v.dateForAll}
        open={datingAll}
        onClose={() => setDatingAll(false)}
        today={today}
        value={oneDate ?? today}
        {...range}
        onChange={(date) => setRows((rs) => rs.map((r) => ({ ...r, date, place: placeOn(r, date) })))}
      />
      {editingRow ? (
        <FixRow
          key={editingRow.key}
          row={editingRow}
          categories={categories}
          usage={usage}
          sources={cashSources[editingRow.currency] ?? []}
          today={today}
          onClose={() => setEditing(null)}
          onDone={(patch) => {
            update(editingRow.key, patch);
            setEditing(null);
          }}
          onRemove={() => {
            setRows((rs) => rs.filter((r) => r.key !== editingRow.key));
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Fix one row (C14, CT14): Name, the amount (cash you paid on the left and the pounds on the right), the
 * category pills, the Date; Remove or Done. Changes apply only on Done; closing leaves the row as it was.
 */
function FixRow({
  row,
  categories,
  usage,
  sources,
  today,
  onClose,
  onDone,
  onRemove,
}: {
  row: VoiceRow;
  categories: Category[];
  usage: Record<string, number>;
  sources: CashSource[];
  today: IsoDate;
  onClose: () => void;
  onDone: (patch: Partial<VoiceRow>) => void;
  onRemove: () => void;
}) {
  const { m, fmt, locale } = useI18n();
  const v = m.voice;
  const cash = row.paidWith === "cash";
  const [name, setName] = useState(row.name);
  const [amount, setAmount] = useState(cash ? localToInputText(row.amount, row.currency) : fmt.inputText(row.amount));
  const [categoryId, setCategoryId] = useState(row.categoryId);
  const [date, setDate] = useState(row.date);
  const [all, setAll] = useState(false);
  const [dating, setDating] = useState(false);
  const local = cash ? parseLocal(amount, row.currency) : null;
  const priced = local !== null && local > 0 ? allocateCash(sources, local) : null;
  const pounds = priced && "home" in priced ? fmt.money(priced.home) : "";
  const categoryLabel = useId();
  // The row's category, then the most used this budget (C14: Grocery, Shopping, Transport).
  const byUse = [...categories].sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0));
  const pills = all ? categories : [...categories.filter((c) => c.id === categoryId), ...byUse.filter((c) => c.id !== categoryId)].slice(0, PILLS);

  function done() {
    const typed = cash ? local : fmt.parse(amount);
    onDone({
      name: name.trim() || row.name,
      categoryId,
      date,
      ...(typed !== null && typed > 0 ? { amount: typed } : {}),
      heard: undefined,
    });
  }

  return (
    <>
      <BottomSheet
        title={v.checkOne}
        open={!dating}
        onClose={onClose}
        dismiss="none"
        aside={row.heard ? <Chip size="read" tone="warning">{v.heardChip(row.heard)}</Chip> : undefined}
      >
        <div className="flex flex-col gap-2">
          <span aria-hidden="true" className="text-label font-semibold text-muted">
            {v.name}
          </span>
          <TextInput label={v.name} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={80} />
        </div>
        {cash ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <span aria-hidden="true" className="text-label font-semibold text-muted">
                {v.cashYouPaid}
              </span>
              <TextInput label={v.cashYouPaid} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" leading={symbolOf(row.currency, locale)} />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-label font-semibold text-muted">{v.amount}</span>
              <span className="flex h-input items-center text-title font-semibold tabular-nums">{pounds}</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <span aria-hidden="true" className="text-label font-semibold text-muted">
              {v.amount}
            </span>
            <TextInput label={v.amount} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <span id={categoryLabel} className="text-label font-semibold text-muted">
            {v.category}
          </span>
          <div role="group" aria-labelledby={categoryLabel} className="relative flex flex-wrap gap-2">
            <CategoryChoice pills={pills} chosenId={categoryId} onChoose={setCategoryId} onMore={all ? null : () => setAll(true)} />
          </div>
        </div>
        <PickerRow icon="calendar" label={v.date} value={isIsoDate(date) ? fmt.dateLabel(date, today) : ""} onOpen={() => setDating(true)} />
        <div className="flex gap-2 pb-4">
          <Button size="bottom" variant="tonal" hug onClick={onRemove}>
            {v.remove}
          </Button>
          <Button size="bottom" variant="primary" className="flex-1" onClick={done}>
            {m.common.done}
          </Button>
        </div>
      </BottomSheet>
      <DatePickerSheet title={v.date} open={dating} onClose={() => setDating(false)} today={today} value={date} min={expenseDateRange(today).min} max={today} onChange={setDate} />
    </>
  );
}

/**
 * Each row's price in pounds (R1): card as said; cash from the oldest withdrawal first at its own rate,
 * taking the ticked rows in order, then the rest. Null when there isn't the cash for it.
 */
function priceRows(rows: VoiceRow[], sources: Record<string, CashSource[]>): Map<number, number | null> {
  const out = new Map<number, number | null>();
  const used: Record<string, { local: number; home: number }> = {};
  for (const r of [...rows.filter((x) => x.included), ...rows.filter((x) => !x.included)]) {
    if (r.paidWith !== "cash") continue;
    const before = used[r.currency] ?? { local: 0, home: 0 };
    const after = allocateCash(sources[r.currency] ?? [], before.local + r.amount);
    if ("short" in after) {
      out.set(r.key, null);
      continue;
    }
    out.set(r.key, after.home - before.home);
    used[r.currency] = { local: before.local + r.amount, home: after.home };
  }
  return out;
}

/** The cash in this row's currency still free before it: what the pots hold less the rows priced from them. */
function cashLeft(sources: CashSource[], rows: VoiceRow[], prices: Map<number, number | null>, row: VoiceRow): number {
  const held = sources.reduce((sum, s) => sum + s.leftLocal, 0);
  const used = rows.filter((r) => r.paidWith === "cash" && r.currency === row.currency && r.key !== row.key && typeof prices.get(r.key) === "number").reduce((sum, r) => sum + r.amount, 0);
  return Math.max(0, held - used);
}

/** Per cash currency: what the ticked rows spend, in local money and pounds, and the cash left after (R51). */
function cashSummary(rows: VoiceRow[], prices: Map<number, number | null>, sources: Record<string, CashSource[]>) {
  const by = new Map<string, { currency: string; local: number; home: number; leftAfter: number }>();
  for (const r of rows) {
    if (r.paidWith !== "cash") continue;
    const s = by.get(r.currency) ?? { currency: r.currency, local: 0, home: 0, leftAfter: (sources[r.currency] ?? []).reduce((sum, x) => sum + x.leftHome, 0) };
    const home = prices.get(r.key) ?? 0;
    by.set(r.currency, { ...s, local: s.local + r.amount, home: s.home + home, leftAfter: s.leftAfter - home });
  }
  return [...by.values()];
}
