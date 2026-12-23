"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { confirmSavingsAction } from "@/app/(app)/budget/fundActions";
import { Button, Card, ChoicePills, FlagCircle, FormError, Icon, IconCircle, Money, ScreenHeader, SegmentedControl, TextInput, type IconName, type Series } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { WaitingPrompt } from "@/lib/data/funds";
import { keepSavingToast } from "./fundToast";
import { toPence, withoutKey } from "./splitPence";

/** A fund or trip the savings can go to: a fund in its own icon and colour, a trip's pot by its flag. */
export type MoveRow = { id: string; name: string; icon?: IconName; colour?: Series; flag?: string };
type Mode = "amount" | "percent";

const STEPS = ["0", "20", "30", "50"];

/**
 * F6 and F6b: Move money into funds. What's waiting, then one card "Split it across funds and trips" with the
 * Amount | Percentage switch inside it (R53). By percentage each row has 0% 20% 30% 50% pills (and 100% when
 * it's the only row); by amount each row has a field with its share beside it. The last line says All moved,
 * or what's still to move, or how much too much. It opens on what was split last time: by percentage when
 * those were the pills' steps, else by amount; with nothing to go on, all of it in the first fund. Move goes
 * back to Saving, whose toast has Undo (R131).
 */
export function MoveToFunds({ prompt, rows }: { prompt: Omit<WaitingPrompt, "prefill"> & { prefill: { fundId: string; amountPence: number }[] }; rows: MoveRow[] }) {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const waitingId = useId();
  const splitId = useId();
  const total = prompt.savingsPence;
  const steps = rows.length === 1 ? [...STEPS, "100"] : STEPS;
  const keys = rows.map((r) => r.id);
  // `kept`: amounts kept as typed on a switch to Percentage when they aren't the pills' steps.
  const [state, setState] = useState<{ mode: Mode; texts: Record<string, string>; kept?: Record<string, number> }>(() => {
    const prefill = prompt.prefill.filter((p) => keys.includes(p.fundId));
    const given = prefill.reduce((sum, p) => sum + p.amountPence, 0);
    const shares = prefill.map((p) => ({ id: p.fundId, pct: total > 0 ? (p.amountPence / total) * 100 : 0 }));
    if (given === total && total > 0 && shares.every((s) => steps.includes(String(s.pct))))
      return { mode: "percent", texts: Object.fromEntries(shares.map((s) => [s.id, String(s.pct)])) };
    if (given > 0) return { mode: "amount", texts: Object.fromEntries(prefill.map((p) => [p.fundId, fmt.money(p.amountPence)])) };
    return { mode: "amount", texts: keys.length > 0 ? { [keys[0]]: fmt.money(total) } : {} };
  });
  const { mode, texts } = state;
  const kept = state.kept ?? {};
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const amounts = toPence(keys, texts, mode, total, fmt.parseOptional, kept);
  const valid = keys.every((k) => amounts[k] !== null);
  const given = keys.reduce((sum, k) => sum + (amounts[k] ?? 0), 0);
  const remaining = total - given;
  const pctOf = (pence: number) => `${total > 0 ? Math.round((pence / total) * 100) : 0}%`;

  function changeMode(next: Mode) {
    const filled = keys.filter((k) => (amounts[k] ?? 0) > 0);
    if (next === "amount") return setState({ mode: next, texts: Object.fromEntries(filled.map((k) => [k, fmt.money(amounts[k]!)])) });
    // To Percentage: only a split that is all in the pills' steps becomes shares. Anything else keeps its
    // amounts as typed (rounding £100/£200 of £300 to 33%/67% would move pence between funds unasked).
    const asShares = filled.every((k) => steps.some((step) => amounts[k]! * 100 === Number(step) * total));
    if (asShares) return setState({ mode: next, texts: Object.fromEntries(filled.map((k) => [k, String((amounts[k]! * 100) / total)])) });
    setState({ mode: next, texts: {}, kept: Object.fromEntries(filled.map((k) => [k, amounts[k]!])) });
  }
  const keptAsTyped = mode === "percent" && Object.keys(kept).length > 0;

  function submit() {
    const parts = rows.flatMap((r) => ((amounts[r.id] ?? 0) > 0 ? [{ fundId: r.id, amountPence: amounts[r.id]!, name: r.name }] : []));
    start(async () => {
      const result = await confirmSavingsAction(
        prompt.periodId,
        parts.map(({ fundId, amountPence }) => ({ fundId, amountPence })),
      );
      if (result.error) return setError(result.error);
      if (result.undoId) keepSavingToast({ kind: "split", undoId: result.undoId, amountPence: total, names: parts.map((p) => p.name) });
      router.push("/budget?tab=saving");
    });
  }

  const status =
    remaining === 0 && valid ? (
      <p className="flex min-h-12 items-center justify-between gap-2 text-label text-positive-fg">
        <span className="flex items-center gap-1.5 font-semibold">
          <Icon name="check" size="sm" />
          {sv.allMoved}
        </span>
        <span className="tabular-nums">{sv.allMovedFigure(fmt.money(total))}</span>
      </p>
    ) : (
      <p className={`flex min-h-12 items-center text-label ${remaining < 0 || !valid ? "text-danger-fg" : "text-warning-fg"}`}>
        {remaining < 0 ? sv.moreThanWaiting(fmt.money(-remaining)) : sv.stillToMove(fmt.money(remaining))}
      </p>
    );

  return (
    <div className="flex flex-1 flex-col gap-4 pb-6" aria-busy={pending || undefined}>
      <ScreenHeader kind="back" backHref="/budget?tab=saving" title={sv.moveToFunds} />
      <Card labelledBy={waitingId}>
        <div className="flex flex-col gap-1">
          <h2 id={waitingId} className="text-caption text-muted">
            {sv.waitingToBeMoved}
          </h2>
          <Money pence={total} size="card" />
        </div>
      </Card>
      <Card labelledBy={splitId} layout="flex flex-col gap-3">
        <h2 id={splitId} className="text-heading font-semibold">
          {sv.splitAcross}
        </h2>
        <SegmentedControl
          label={sv.splitHow}
          size="card"
          value={mode}
          onChange={changeMode}
          options={[
            { value: "amount", label: sv.byAmount },
            { value: "percent", label: sv.byPercent },
          ]}
        />
        {keptAsTyped ? <p className="text-caption text-muted">{sv.keptAmounts}</p> : null}
        <div>
          {rows.map((row) => (
            <div key={row.id} className="flex flex-col gap-2.5 border-b border-border py-3">
              <span className="flex items-center gap-3">
                {row.flag ? <FlagCircle flag={row.flag} /> : <IconCircle icon={row.icon ?? "savings"} tone={row.colour ?? 1} />}
                <span className="min-w-0 flex-1 truncate text-row font-medium">{row.name}</span>
                {mode === "percent" ? <span className="shrink-0 text-row font-semibold tabular-nums">{fmt.money(amounts[row.id] ?? 0)}</span> : null}
              </span>
              {mode === "percent" ? (
                <ChoicePills
                  label={sv.shareFor(row.name)}
                  value={row.id in kept ? null : steps.includes(texts[row.id] ?? "0") ? (texts[row.id] ?? "0") : null}
                  onChange={(v) => setState((s) => ({ ...s, texts: { ...s.texts, [row.id]: v }, kept: withoutKey(s.kept, row.id) }))}
                  options={steps.map((v) => ({ value: v, label: `${v}%` }))}
                />
              ) : (
                <TextInput
                  label={sv.amountFor(row.name)}
                  inputMode="decimal"
                  autoComplete="off"
                  value={texts[row.id] ?? ""}
                  placeholder={fmt.moneyTrim(0)}
                  onChange={(e) => setState((s) => ({ ...s, texts: { ...s.texts, [row.id]: e.target.value } }))}
                  aside={<span>{sv.shareOf(pctOf(amounts[row.id] ?? 0), fmt.moneyTrim(total))}</span>}
                />
              )}
            </div>
          ))}
          {status}
        </div>
      </Card>
      {error ? <FormError>{error}</FormError> : null}
      <div className="mt-auto">
        <Button size="bottom" variant="primary" disabled={pending || !valid || remaining !== 0} onClick={submit}>
          {sv.moveAmount(fmt.money(total))}
        </Button>
      </div>
    </div>
  );
}
