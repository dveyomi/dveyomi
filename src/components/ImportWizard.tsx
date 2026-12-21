"use client";

import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { findDuplicatesAction, importAction } from "@/app/(app)/settings/import/actions";
import {
  Button,
  Checkbox,
  EmptyState,
  FieldError,
  IconCircle,
  ListCard,
  ListPickerSheet,
  ListRow,
  PickerRow,
  Tip,
  type CircleTone,
  type IconName,
} from "@/components/ds";
import { type IsoDate } from "@/lib/calc";
import { suggestionFor } from "@/lib/calc/suggestCategory";
import type { Kind } from "@/lib/validation/budgetEdit";
import {
  DATE_FORMATS,
  guessMapping,
  ImportFileError,
  importLimitError,
  looksLikeCashWithdrawal,
  mapRows,
  type DateFormat,
  type ImportRow,
  type MoneyOut,
  type RowNote,
} from "@/lib/import/csv";
import { IMPORT_ACCEPT, readImportFile } from "@/lib/import/readFile";
import { categoryIcon, categorySeries } from "./categoryIcon";

type Category = { id: string; name: string; kind: Kind; icon?: string | null; colour?: string | null };

type ImportWizardProps = {
  /** The user's categories. */
  categories: Category[];
  /** The user's today: dates more than 10 years before it or a year after it are listed as errors. */
  today: IsoDate;
  /** Each name's newest category (nameKey → category id): a row with a name used before gets it. */
  lastByName?: Record<string, string>;
  /** Shown before a file is chosen: Recent imports and what's good to know. */
  children?: ReactNode;
};

type FileState = { name: string; rows: string[][]; hasHeader: boolean };
type Settings = { date: number | null; amount: number | null; name: number | null; dateFormat: DateFormat; moneyOut: MoneyOut };
/** `duplicates`: the rows that look like duplicates, by index, with what each looks like. */
type Preview = { rows: ImportRow[]; errors: RowNote[]; skipped: RowNote[]; duplicates: Map<number, string> };
/** A row's category, and whether Pocket picked it (shown "· Suggested"). */
type RowCategory = { id: string; suggested: boolean };
type Picking = "date" | "name" | "amount" | "dateFormat" | "moneyOut";

/** How many rows the Preview card shows before See all (C16). */
const SHOWN_ROWS = 4;
/** How many problem rows are listed before "and N more". */
const LISTED_ERRORS = 50;

/** A column's heading (or "Column 2"), and an example from the first data row. */
function columnOptions(m: Messages, rows: string[][], hasHeader: boolean) {
  const width = Math.max(0, ...rows.slice(0, 21).map((r) => r.length));
  const sample = rows[hasHeader ? 1 : 0] ?? [];
  return Array.from({ length: width }, (_, i) => {
    const heading = hasHeader ? rows[0][i]?.trim() : "";
    const example = sample[i]?.trim();
    return {
      value: String(i),
      name: heading || m.importer.column(i + 1),
      detail: example && example.length > 24 ? `${example.slice(0, 23)}…` : example || undefined,
    };
  });
}

/**
 * C16 Import from a file. Choose a bank's CSV or Excel export; Pocket guesses which column is which
 * (each can be changed in its sheet) and shows every row it found on the same screen, each with a
 * category suggested from its name. A row Pocket can't place starts unticked with "Pick a category";
 * duplicates and cash withdrawals start unticked too. Nothing is saved until "Import N expenses".
 */
export function ImportWizard({ categories, today, lastByName = {}, children }: ImportWizardProps) {
  const { m, fmt } = useI18n();
  const w = m.importer;
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<FileState | null>(null);
  const [settings, setSettings] = useState<Settings>({ date: null, amount: null, name: null, dateFormat: "DD/MM/YYYY", moneyOut: "negative" });
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [picking, setPicking] = useState<Picking | null>(null);

  const [preview, setPreview] = useState<Preview | null>(null);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [rowCategory, setRowCategory] = useState<Map<number, RowCategory>>(new Map());
  // Categories picked by hand, by the row's line in the file: reading it again with other settings keeps them.
  const [handPicked, setHandPicked] = useState<Map<number, string>>(new Map());
  const [editing, setEditing] = useState<{ index: number; tick: boolean } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [inserted, setInserted] = useState<number | null>(null);
  const build = useRef(0);
  const columnsId = useId();
  const previewId = useId();

  // A chosen file and its checks live only in this page until Import: warn before leaving.
  const unsaved = file !== null && inserted === null;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const looks = useMemo(() => {
    const series = categorySeries(categories.map((c) => ({ id: c.id, name: c.name, colour: c.colour ?? null })));
    return new Map(
      categories.map((c) => [c.id, { icon: categoryIcon({ icon: c.icon ?? null, kind: c.kind, name: c.name }), tone: (series.get(c.id) ?? "other") as CircleTone }]),
    );
  }, [categories]);
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const history = useMemo(() => new Map(Object.entries(lastByName)), [lastByName]);

  /** Reads the file with these settings and checks the rows for duplicates, keeping the hand-picked categories. */
  async function read(f: FileState, s: Settings, picks: Map<number, string>) {
    const token = ++build.current;
    setMapError(null);
    setImportError(null);
    const { date, amount, name } = s;
    const fail = (message: string) => {
      setPreview(null);
      setMapError(message);
    };
    if (date === null || amount === null || name === null) return fail(w.chooseColumns);
    if (new Set([date, amount, name]).size < 3) return fail(w.differentColumns);
    const limit = importLimitError({ dataRows: f.rows.length - (f.hasHeader ? 1 : 0) });
    if (limit) return fail(limit);
    const mapped = mapRows(f.rows, { date, amount, name, dateFormat: s.dateFormat, moneyOut: s.moneyOut, hasHeader: f.hasHeader }, today, m);
    setChecking(true);
    try {
      const result = mapped.ok.length > 0 ? await findDuplicatesAction(mapped.ok) : { duplicates: [] };
      if (token !== build.current) return;
      if ("error" in result) return fail(result.error);
      const duplicates = new Map(result.duplicates.map((d) => [d.index, d.label] as const));
      const cats = new Map<number, RowCategory>();
      mapped.ok.forEach((r, i) => {
        const own = picks.get(r.row);
        const hit = suggestionFor(r.name, history, categories);
        if (own && categories.some((c) => c.id === own)) cats.set(i, { id: own, suggested: false });
        else if (hit) cats.set(i, { id: hit.categoryId, suggested: true });
      });
      setPreview({ rows: mapped.ok, errors: mapped.errors, skipped: mapped.skipped, duplicates });
      setRowCategory(cats);
      // Duplicates, cash withdrawals (taken out, not spent) and rows with no category start unticked.
      setTicked(new Set(mapped.ok.map((_, i) => i).filter((i) => cats.has(i) && !duplicates.has(i) && !looksLikeCashWithdrawal(mapped.ok[i].name))));
      setShowAll(false);
    } catch {
      if (token === build.current) fail(w.duplicatesFailed);
    } finally {
      if (token === build.current) setChecking(false);
    }
  }

  async function chooseFile(chosen: File) {
    setUploadError(null);
    setReading(true);
    try {
      const rows = await readImportFile(chosen, m);
      const guess = guessMapping(rows);
      const limit = importLimitError({ dataRows: rows.length - (guess.hasHeader ? 1 : 0) });
      if (limit) {
        setUploadError(limit);
        return;
      }
      const f = { name: chosen.name, rows, hasHeader: guess.hasHeader };
      const s: Settings = { date: guess.date, amount: guess.amount, name: guess.name, dateFormat: guess.dateFormat, moneyOut: "negative" };
      setFile(f);
      setSettings(s);
      setPreview(null);
      setInserted(null);
      setHandPicked(new Map());
      await read(f, s, new Map());
    } catch (e) {
      setUploadError(e instanceof ImportFileError ? e.message : w.unreadable);
    } finally {
      setReading(false);
    }
  }

  function change(next: Partial<Settings>) {
    if (!file) return;
    const s = { ...settings, ...next };
    setSettings(s);
    void read(file, s, handPicked);
  }

  async function runImport() {
    if (!file || !preview || ticked.size === 0) return;
    setImportError(null);
    setImporting(true);
    try {
      const chosen = preview.rows.map((r, i) => ({ r, i })).filter(({ i }) => ticked.has(i) && rowCategory.has(i));
      const batchCategory = rowCategory.get(chosen[0].i)!.id;
      const rows = chosen.map(({ r, i }) => {
        const own = rowCategory.get(i)!.id;
        return own !== batchCategory ? { ...r, categoryId: own } : r;
      });
      const result = await importAction({ filename: file.name, categoryId: batchCategory, rows });
      if ("error" in result) {
        setImportError(result.error);
        return;
      }
      setInserted(result.inserted);
    } catch {
      setImportError(w.importFailed);
    } finally {
      setImporting(false);
    }
  }

  function startAgain() {
    setFile(null);
    setPreview(null);
    setHandPicked(new Map());
    setInserted(null);
    setMapError(null);
  }

  function toggleRow(i: number, on: boolean) {
    if (on && !rowCategory.has(i)) {
      setEditing({ index: i, tick: true });
      return;
    }
    setTicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(i);
      else next.delete(i);
      return next;
    });
  }

  function pickCategory(id: string) {
    if (!editing) return;
    const { index, tick } = editing;
    setRowCategory((prev) => new Map(prev).set(index, { id, suggested: false }));
    const line = preview?.rows[index]?.row;
    if (line !== undefined) setHandPicked((prev) => new Map(prev).set(line, id));
    if (tick) setTicked((prev) => new Set(prev).add(index));
  }

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept={IMPORT_ACCEPT}
      aria-label={w.fileLabel}
      className="sr-only"
      tabIndex={-1}
      disabled={reading}
      onChange={(e) => {
        const chosen = e.target.files?.[0];
        e.target.value = "";
        if (chosen) void chooseFile(chosen);
      }}
    />
  );
  const openFile = () => inputRef.current?.click();

  if (inserted !== null) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <EmptyState
          size="screen"
          icon="check"
          title={w.imported(w.count(inserted, "expense"))}
          body={w.importedBody}
          action={{ label: w.seeExpenses, href: "/expenses" }}
        />
        <Button size="bottom" variant="text" onClick={startAgain}>
          {w.another}
        </Button>
      </div>
    );
  }

  if (!file) {
    return (
      <div className="flex flex-col gap-4">
        {fileInput}
        <ListCard startsWith="row">
          <ListRow icon={<IconCircle icon="file" tone="brand" />} title={w.fileLabel} detail={w.fileHint} onClick={openFile} />
        </ListCard>
        <p className="px-1 text-label text-muted">{w.uploadIntro}</p>
        {uploadError ? <FieldError announce>{uploadError}</FieldError> : null}
        <Button size="bottom" variant="primary" onClick={openFile} disabled={reading}>
          {w.chooseFileButton}
        </Button>
        {children}
      </div>
    );
  }

  const dataRows = file.rows.length - (file.hasHeader ? 1 : 0);
  const dates = preview?.rows.map((r) => r.date).sort() ?? [];
  const range = dates.length > 0 ? dayRange(fmt, w, dates[0], dates[dates.length - 1]) : null;
  const columns = columnOptions(m, file.rows, file.hasHeader);
  const columnValue = (i: number | null) => (i === null ? w.noColumn : (columns[i]?.name ?? w.column(i + 1)));
  const columnRows: { key: "date" | "name" | "amount"; label: string }[] = [
    { key: "date", label: w.columnDate },
    { key: "name", label: w.columnName },
    { key: "amount", label: w.columnAmount },
  ];
  const signName = (s: MoneyOut) => (s === "negative" ? w.minus : w.plus);
  const shown = preview ? (showAll ? preview.rows : preview.rows.slice(0, SHOWN_ROWS)) : [];
  const duplicatesLeft = preview ? [...preview.duplicates.keys()].filter((i) => !ticked.has(i)).length : 0;
  const editingRow = editing && preview ? preview.rows[editing.index] : null;

  return (
    <div className="flex flex-1 flex-col gap-4">
      {fileInput}
      <ListCard startsWith="row">
        <ListRow
          icon={<IconCircle icon="file" tone="brand" />}
          title={file.name}
          detail={range ? w.fileLine(w.count(dataRows, "row"), range) : w.count(dataRows, "row")}
          trailing={
            <Button size="card" variant="text" onClick={openFile} disabled={reading}>
              {w.change}
            </Button>
          }
        />
      </ListCard>

      <ListCard labelledBy={columnsId}>
        <div className="flex min-h-12 items-center">
          <h2 id={columnsId} className="text-heading font-semibold">
            {w.matchColumns}
          </h2>
        </div>
        {columnRows.map((c) => (
          <PickerRow key={c.key} look="grouped" label={c.label} value={columnValue(settings[c.key])} onOpen={() => setPicking(c.key)} />
        ))}
        <PickerRow look="grouped" label={w.datesAs} value={settings.dateFormat} onOpen={() => setPicking("dateFormat")} />
        <PickerRow look="grouped" label={w.spendingIs} value={signName(settings.moneyOut)} onOpen={() => setPicking("moneyOut")} />
      </ListCard>

      {mapError ? <FieldError announce>{mapError}</FieldError> : null}

      {preview ? (
        <>
          <p className="px-1 text-body text-muted" aria-live="polite">
            {preview.rows.length > 0 ? w.found(preview.rows.length) : w.nothingImportable}
          </p>
          {preview.rows.length > 0 ? (
            <ListCard labelledBy={previewId}>
              <div className="flex min-h-12 items-center justify-between gap-3">
                <h2 id={previewId} className="text-heading font-semibold">
                  {w.previewTitle}
                </h2>
                {!showAll && preview.rows.length > SHOWN_ROWS ? (
                  <Button size="card" variant="text" onClick={() => setShowAll(true)}>
                    {w.seeAllN(preview.rows.length)}
                  </Button>
                ) : null}
              </div>
              {shown.map((r, i) => {
                const own = rowCategory.get(i);
                const duplicate = preview.duplicates.get(i);
                const name = own ? (categoryName.get(own.id) ?? "") : "";
                const look = own ? looks.get(own.id) : undefined;
                const icon: IconName = look?.icon ?? "question";
                const detail = duplicate
                  ? duplicate
                  : looksLikeCashWithdrawal(r.name)
                    ? m.cash.looksLikeCash
                    : own
                      ? own.suggested
                        ? w.suggestedCategory(name)
                        : name
                      : w.pickCategory;
                return (
                  <ListRow
                    key={r.row}
                    icon={<IconCircle icon={icon} tone={look?.tone ?? 5} />}
                    title={r.name}
                    detail={detail}
                    amount={fmt.money(r.amountPence)}
                    amountDetail={fmt.shortDate(r.date)}
                    onClick={() => setEditing({ index: i, tick: false })}
                    actionLabel={w.categoryFor(r.name, own ? name : w.pickCategory)}
                    trailing={<Checkbox label={w.includeRow(r.name)} hideLabel checked={ticked.has(i)} onChange={(on) => toggleRow(i, on)} />}
                  />
                );
              })}
            </ListCard>
          ) : null}
          {duplicatesLeft > 0 ? <Tip tone="info">{w.alreadyIn(duplicatesLeft)}</Tip> : null}
          {preview.skipped.length > 0 ? (
            <Tip tone="info">
              {w.creditsLeftOut(
                w.count(preview.skipped.length, "row"),
                preview.skipped.length,
                preview.skipped.length <= 10 ? preview.skipped.map((s) => s.row).join(", ") : null,
              )}
            </Tip>
          ) : null}
          {preview.errors.length > 0 ? (
            <Tip tone="danger">
              <span className="block font-semibold">{w.cantImport(w.count(preview.errors.length, "row"))}</span>
              {preview.errors.slice(0, LISTED_ERRORS).map((e) => (
                <span key={e.row} className="mt-1 block">
                  {w.rowReason(e.row, e.reason)}
                </span>
              ))}
              {preview.errors.length > LISTED_ERRORS ? <span className="mt-1 block">{w.andMore(preview.errors.length - LISTED_ERRORS)}</span> : null}
            </Tip>
          ) : null}
        </>
      ) : null}

      <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 bg-bg px-4 pt-3 pb-4">
        {importError ? <FieldError announce>{importError}</FieldError> : null}
        <Button size="bottom" variant="primary" onClick={runImport} disabled={!preview || checking || importing || ticked.size === 0}>
          {importing ? w.importing : w.importN(w.count(ticked.size, "expense"))}
        </Button>
      </div>

      {(["date", "name", "amount"] as const).map((key) => (
        <ListPickerSheet
          key={key}
          title={columnRows.find((c) => c.key === key)!.label}
          open={picking === key}
          onClose={() => setPicking(null)}
          options={columns}
          value={settings[key] === null ? "" : String(settings[key])}
          onChange={(v) => change({ [key]: Number(v) })}
        />
      ))}
      <ListPickerSheet
        title={w.datesAs}
        open={picking === "dateFormat"}
        onClose={() => setPicking(null)}
        options={DATE_FORMATS.map((f) => ({ value: f, name: f }))}
        value={settings.dateFormat}
        onChange={(v) => change({ dateFormat: v })}
      />
      <ListPickerSheet<MoneyOut>
        title={w.spendingIs}
        subtitle={w.negativeNote}
        open={picking === "moneyOut"}
        onClose={() => setPicking(null)}
        options={[
          { value: "negative", name: w.minus },
          { value: "positive", name: w.plus },
        ]}
        value={settings.moneyOut}
        onChange={(v) => change({ moneyOut: v })}
      />
      <ListPickerSheet
        title={editingRow ? w.categoryForTitle(editingRow.name) : w.category}
        open={editingRow !== null}
        onClose={() => setEditing(null)}
        options={categories.map((c) => ({
          value: c.id,
          name: c.name,
          detail: c.kind === "need" ? w.needs : w.wants,
          icon: looks.get(c.id)?.icon,
          tint: looks.get(c.id)?.tone,
        }))}
        value={editing ? (rowCategory.get(editing.index)?.id ?? "") : ""}
        onChange={pickCategory}
      />
    </div>
  );
}

/** "1–12 Dec" in one month (C16), else the period's own range. */
function dayRange(fmt: ReturnType<typeof useI18n>["fmt"], w: Messages["importer"], start: IsoDate, end: IsoDate): string {
  if (start.slice(0, 7) !== end.slice(0, 7)) return fmt.periodRange(start, end);
  if (start === end) return fmt.dayMonth(start);
  return w.dayRange({ dayMonth: fmt.dayMonth(start), day: Number(start.slice(8)) }, { dayMonth: fmt.dayMonth(end), day: Number(end.slice(8)) });
}
