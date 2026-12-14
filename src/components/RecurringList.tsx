"use client";

import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  cancelAction,
  changeAmountAction,
  pauseAction,
  resumeAction,
  skipNextAction,
} from "@/app/(app)/expenses/recurring/actions";
import {
  AmountInput,
  Badge,
  BottomSheet,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  ListRow,
  Money,
  Notice,
  TextField,
} from "@/components/ui";
import {
  addDays,
  dueOccurrences,
  freedByPause,
  type IsoDate,
  type Period,
  type RecurringStatus,
} from "@/lib/calc";
import type { RecurringItem } from "@/lib/data/recurring";
import { isIsoDate } from "@/lib/validation/expense";

type RecurringListProps = {
  rules: RecurringItem[];
  /** The budget period containing today: what pausing frees is counted in it. */
  period: Period;
  today: IsoDate;
};

type Mode = "menu" | "pause" | "amount";

type GroupKey = "monthly" | "payingOff" | "annually" | "weekly" | "fortnightly" | "quarterly" | "paused";
const ORDER: GroupKey[] = ["monthly", "payingOff", "annually", "weekly", "fortnightly", "quarterly", "paused"];

function groupOf(r: RecurringItem): GroupKey {
  if (r.status.kind === "paused") return "paused";
  if (r.rule.endDate) return "payingOff";
  return r.frequency;
}

/** The All tab's groups: Every month, Paying off (any end date), Every year, the other frequencies, Paused last. */
export function groupRules(rules: RecurringItem[], today: IsoDate) {
  const live = rules.filter((r) => !(r.status.kind === "ends" && (r.status.on < today || !r.nextDue)));
  return ORDER.map((key) => ({
    key,
    label: (m: Messages) => m.recurring.upcoming.groups[key],
    rules: live.filter((r) => groupOf(r) === key),
  })).filter((g) => g.rules.length > 0);
}

/** The row's second line: "18th · Wants", "3 of 4 left", "Paused until 5 Feb" or "Next 23 Nov · Wants". */
function rowLine(r: RecurringItem, key: GroupKey, m: Messages, fmt: Format, today: IsoDate): string {
  const line = scheduleLine(r, key, m, fmt, today);
  return r.debt ? `${line} · ${m.debts.paysOff(fmt.moneyTrim(r.debt.leftPence))}` : line;
}

function scheduleLine(r: RecurringItem, key: GroupKey, m: Messages, fmt: Format, today: IsoDate): string {
  const u = m.recurring.upcoming;
  const kind = m.kinds.plural[r.categoryKind];
  if (key === "paused" && r.status.kind === "paused") return u.pausedSince(shortDate(fmt, r.status.until, today));
  if (key === "payingOff" && r.rule.endDate) {
    const total = dueOccurrences(r.rule, r.rule.anchorDate, r.rule.endDate).length;
    const left = dueOccurrences(r.rule, today, r.rule.endDate).length;
    return u.instalmentsLeft(left, total);
  }
  if (key === "monthly" || key === "annually") {
    const day = u.dayOfMonth(Number(r.rule.anchorDate.slice(8)));
    return `${key === "annually" ? shortDate(fmt, r.rule.anchorDate, r.rule.anchorDate) : day} · ${kind}`;
  }
  return r.nextDue ? `${m.recurring.next(shortDate(fmt, r.nextDue, today))} · ${kind}` : kind;
}

/** What the live payments cost: a month (weekly ×52/12, fortnightly ×26/12, quarterly ÷3) and a year (yearly ones). */
export function monthlyAndYearly(rules: RecurringItem[]): { monthPence: number; yearPence: number } {
  let month = 0;
  let year = 0;
  for (const r of rules) {
    if (r.status.kind !== "active" && r.status.kind !== "ends") continue;
    if (r.status.kind === "ends" && !r.nextDue) continue;
    const p = r.currentPence;
    if (r.frequency === "annually") year += p;
    else month += r.frequency === "weekly" ? (p * 52) / 12 : r.frequency === "fortnightly" ? (p * 26) / 12 : r.frequency === "quarterly" ? p / 3 : p;
  }
  return { monthPence: Math.round(month), yearPence: year };
}

function totalsLine(rules: RecurringItem[], m: Messages, fmt: Format): string {
  const { monthPence, yearPence } = monthlyAndYearly(rules);
  return m.recurring.upcoming.totals(fmt.money(monthPence), yearPence > 0 ? fmt.money(yearPence) : null);
}

/** "23 Nov", or "1 Jan 2027" in another year. */
const shortDate = (fmt: Format, d: IsoDate, today: IsoDate) =>
  d.slice(0, 4) === today.slice(0, 4) ? fmt.dayMonth(d) : fmt.dayMonthYear(d);

/** The status as a badge; `compact` (list rows) says just "Paused", the row's second line saying when it resumes. */
function StatusBadgeFor({ status, today, compact = false }: { status: RecurringStatus; today: IsoDate; compact?: boolean }) {
  const { m, fmt } = useI18n();
  const r = m.recurring;
  if (status.kind === "paused") {
    return <Badge tone="warning">{compact ? r.paused : r.pausedUntil(shortDate(fmt, status.until, today))}</Badge>;
  }
  if (status.kind === "ends") {
    const on = shortDate(fmt, status.on, today);
    return <Badge tone="neutral">{status.on < today ? r.ended(on) : r.ends(on)}</Badge>;
  }
  return <Badge tone="positive">{r.active}</Badge>;
}

/**
 * The recurring payments list (§5.8): each payment with its category, amount
 * today, how often, the next date it will be added and its status. Tapping
 * one opens its actions: Pause until a date (showing what that frees in this
 * budget period, with no question asked), Skip next, Resume, Change amount
 * from a date, and Cancel (after confirming; past payments stay).
 */
export function RecurringList({ rules, period, today }: RecurringListProps) {
  const { m, fmt } = useI18n();
  const rc = m.recurring;
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("menu");
  const [pauseUntil, setPauseUntil] = useState<IsoDate>(period.nextStart);
  const [amountText, setAmountText] = useState("");
  const [amountFrom, setAmountFrom] = useState<IsoDate>(today);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A refusal that belongs to one field of the Change amount step. */
  const [fieldError, setFieldError] = useState<{ field: "amount" | "from"; message: string } | null>(null);
  const [status, setStatus] = useState("");
  const [busy, startBusy] = useTransition();
  const open = rules.find((r) => r.id === openId) ?? null;
  const tomorrow = addDays(today, 1);

  function show(rule: RecurringItem) {
    setOpenId(rule.id);
    setMode("menu");
    setError(null);
    setFieldError(null);
    setPauseUntil(period.nextStart);
    setAmountText("");
    setAmountFrom(rule.nextDue && rule.nextDue > today ? rule.nextDue : today);
  }

  function close() {
    setOpenId(null);
    setError(null);
  }

  function act(done: string, run: () => Promise<{ error?: string; field?: "amount" | "from" }>) {
    setError(null);
    setFieldError(null);
    startBusy(async () => {
      try {
        const result = await run();
        if (result.error && result.field) return setFieldError({ field: result.field, message: result.error });
        if (result.error) return setError(result.error);
      } catch {
        return setError(rc.failed);
      }
      setStatus(done);
      setOpenId(null);
      router.refresh();
    });
  }

  if (rules.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="repeat"
          title={rc.emptyTitle}
          body={rc.emptyBody}
          action={
            <ButtonLink href="/expenses/new?returnTo=%2Fexpenses%2Frecurring" variant="primary" icon="plus">
              {rc.addExpense}
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  const freed =
    open && isIsoDate(pauseUntil) && pauseUntil > today
      ? freedByPause(open.rule, open.prices, pauseUntil, period, today)
      : null;
  const amountPence = fmt.parse(amountText);
  const ended = open?.status.kind === "ends";

  return (
    <>
      <p role="status" className="sr-only">
        {status}
      </p>
      {groupRules(rules, today).map((g) => (
        <Card as="section" key={g.key} aria-labelledby={`rec-${g.key}`} className="flex flex-col px-2 pt-1.5 md:px-4">
          <h2 id={`rec-${g.key}`} className="flex min-h-11 items-center px-2 text-body font-semibold">
            {g.label(m)}
          </h2>
          <ul aria-label={g.label(m)} className="flex flex-col [&>*+*]:border-t [&>*+*]:border-border">
            {g.rules.map((r) => (
              <li key={r.id}>
                <ListRow
                  icon="repeat"
                  onClick={() => show(r)}
                  title={r.name}
                  subtitle={<span className="block truncate">{rowLine(r, g.key, m, fmt, today)}</span>}
                  trailing={<Money pence={r.currentPence} />}
                />
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <p className="px-2 text-center text-caption text-muted tabular-nums">{totalsLine(rules, m, fmt)}</p>
      <BottomSheet open={open !== null} onClose={close} title={open?.name ?? ""} dismiss="cancel">
        {open ? (
          <div className="flex flex-col gap-5">
            {error ? (
              <div role="alert">
                <Notice tone="danger">{error}</Notice>
              </div>
            ) : null}

            {mode === "menu" ? (
              <>
                <div className="flex flex-col gap-1">
                  <Money pence={open.currentPence} size="display" />
                  <span className="text-body text-muted">
                    {open.categoryName} · {m.repeat.frequency[open.frequency]}
                  </span>
                  <span className="text-body text-text">
                    {open.nextDue ? rc.nextPayment(fmt.weekdayDate(open.nextDue)) : rc.noMore}
                  </span>
                  <span className="mt-1">
                    <StatusBadgeFor status={open.status} today={today} />
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  {open.status.kind === "paused" ? (
                    <Button variant="primary" fullWidth disabled={busy} onClick={() => act(rc.resumed(open.name), () => resumeAction(open.id))}>
                      {rc.resume}
                    </Button>
                  ) : null}
                  {!ended && open.status.kind !== "paused" ? (
                    <Button variant="secondary" fullWidth disabled={busy} onClick={() => setMode("pause")}>
                      {rc.pause}
                    </Button>
                  ) : null}
                  {!ended && open.nextDue ? (
                    <Button
                      variant="secondary"
                      fullWidth
                      disabled={busy}
                      onClick={() => act(rc.skipped(open.name, shortDate(fmt, open.nextDue!, today)), () => skipNextAction(open.id))}
                    >
                      {rc.skipNext(shortDate(fmt, open.nextDue, today))}
                    </Button>
                  ) : null}
                  {!ended ? (
                    <Button variant="secondary" fullWidth disabled={busy} onClick={() => setMode("amount")}>
                      {rc.changeAmount}
                    </Button>
                  ) : null}
                  {!ended ? (
                    <Button variant="danger" fullWidth disabled={busy} onClick={() => setConfirmingCancel(true)}>
                      {rc.cancelRecurring}
                    </Button>
                  ) : (
                    <p className="text-body text-muted">{rc.cancelled}</p>
                  )}
                </div>
              </>
            ) : null}

            {mode === "pause" ? (
              <>
                <TextField
                  label={rc.pauseUntil}
                  type="date"
                  value={pauseUntil}
                  min={tomorrow}
                  onChange={(e) => setPauseUntil(e.target.value)}
                  autoFocus
                  hint={
                    isIsoDate(pauseUntil) && pauseUntil > today
                      ? rc.startAgain(fmt.relativeDay(pauseUntil, today))
                      : rc.startAgainDay
                  }
                  required
                />
                {freed !== null ? (
                  <p className="text-title font-semibold text-text">{rc.frees(fmt.money(freed))}</p>
                ) : (
                  <p className="text-body text-muted">{rc.chooseAfterToday}</p>
                )}
                <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
                  <Button variant="secondary" onClick={() => setMode("menu")}>
                    {rc.back}
                  </Button>
                  <Button
                    variant="primary"
                    disabled={busy || freed === null}
                    onClick={() => act(rc.pausedDone(open.name), () => pauseAction(open.id, pauseUntil))}
                  >
                    {busy ? rc.pausing : rc.pausePayments}
                  </Button>
                </div>
              </>
            ) : null}

            {mode === "amount" ? (
              <>
                <AmountInput
                  label={rc.newAmount}
                  value={amountText}
                  onChange={(text) => {
                    setAmountText(text);
                    if (fieldError?.field === "amount") setFieldError(null);
                  }}
                  error={fieldError?.field === "amount" ? fieldError.message : null}
                  autoFocus
                />
                <TextField
                  label={rc.from}
                  type="date"
                  value={amountFrom}
                  min={today}
                  error={fieldError?.field === "from" ? fieldError.message : null}
                  onChange={(e) => {
                    setAmountFrom(e.target.value);
                    if (fieldError?.field === "from") setFieldError(null);
                  }}
                  hint={rc.fromHint}
                  required
                />
                <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
                  <Button variant="secondary" onClick={() => setMode("menu")}>
                    {rc.back}
                  </Button>
                  <Button
                    variant="primary"
                    disabled={busy || amountPence === null || amountPence < 1 || !isIsoDate(amountFrom)}
                    onClick={() =>
                      act(rc.amountChanged(open.name), () => changeAmountAction(open.id, amountFrom, amountPence))
                    }
                  >
                    {busy ? m.common.saving : rc.saveAmount}
                  </Button>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        open={confirmingCancel && open !== null}
        title={rc.cancelTitle(open?.name ?? "")}
        body={rc.cancelBody}
        confirmLabel={rc.cancelPayment}
        cancelLabel={rc.keepIt}
        tone="danger"
        onConfirm={() => {
          setConfirmingCancel(false);
          if (open) act(rc.cancelledDone(open.name), () => cancelAction(open.id));
        }}
        onCancel={() => setConfirmingCancel(false)}
      />
    </>
  );
}
