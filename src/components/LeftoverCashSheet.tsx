"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { closeCashAction } from "@/app/(app)/expenses/cash/actions";
import { formatLocal } from "@/lib/cashCurrency";
import type { CashPot } from "@/lib/data/cash";
import type { Kind } from "@/lib/validation/budgetEdit";
import { validateCloseCash, type CloseCashField } from "@/lib/validation/cash";
import { BottomSheet, Button, CategoryPill, ChoiceCards, FieldError, FormError, RowInput } from "@/components/ds";

type How = "spent" | "exchanged";

type LeftoverCashSheetProps = {
  pot: CashPot;
  categories: { id: string; name: string; kind: Kind }[];
  open: boolean;
  onClose: () => void;
};

/**
 * Leftover cash (spec 2026-12-11): spent but not logged (one cash expense for
 * all of it, today) or exchanged back (any loss is an expense; a gain records
 * nothing). Nothing is asked at a trip's end; this is only opened by hand. No board draws it: built from
 * ds pieces (Task 14), its category as words-only pills, as C14's sheet has them. It reads like the trip's
 * question (H4-8): the same answers, and one Confirm because it already happened (R17); the sheet's own
 * Cancel closes it (DSR §7, a sheet with its own save button). Audit 24 Dec: it had Cancel + Done.
 */
export function LeftoverCashSheet({ pot, categories, open, onClose }: LeftoverCashSheetProps) {
  const i18n = useI18n();
  const { m, fmt, locale } = i18n;
  const c = m.cash;
  const router = useRouter();
  const [how, setHow] = useState<How | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [receivedText, setReceivedText] = useState("");
  const [error, setError] = useState<{ message: string; field?: CloseCashField } | null>(null);
  const [busy, startBusy] = useTransition();
  const categoryLabel = useId();
  const categoryError = useId();

  const received = fmt.parseOptional(receivedText);
  const loss = how === "exchanged" && received !== null && receivedText.trim() !== "" ? pot.leftHome - received : null;
  // Needs first, then wants, as the add form lists them.
  const ordered = [...categories.filter((x) => x.kind === "need"), ...categories.filter((x) => x.kind === "want")];
  const fieldError = (field: CloseCashField) => (error?.field === field ? error.message : null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const values = { currency: pot.currency, how, categoryId, homeReceived: how === "exchanged" && receivedText.trim() !== "" ? received : null };
    const checked = validateCloseCash(values, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    setError(null);
    startBusy(async () => {
      const result = await closeCashAction(checked.input);
      if (result) return setError({ message: result.error, field: result.field });
      onClose();
      router.refresh();
    });
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={c.leftoverTitle(pot.currency)} dismiss="cancel">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="text-label text-muted">{c.leftoverBody(formatLocal(pot.leftLocal, pot.currency, locale), fmt.money(pot.leftHome))}</p>
        {error && (!error.field || error.field === "how") ? (
          <FormError>
            {error.message}
          </FormError>
        ) : null}
        <ChoiceCards<How>
          label={c.leftoverChoice}
          value={how ?? ("" as How)}
          onChange={(v) => {
            setHow(v);
            setError(null);
          }}
          options={[
            { value: "spent", title: c.spentIt, body: c.spentItHint },
            { value: "exchanged", title: c.exchangedIt, body: c.exchangedItHint },
          ]}
        />
        {how ? (
          <div className="flex flex-col gap-2">
            <span id={categoryLabel} className="text-label font-semibold text-muted">
              {c.category}
            </span>
            <div role="group" aria-labelledby={categoryLabel} aria-describedby={fieldError("categoryId") ? categoryError : undefined} className="flex flex-wrap gap-2">
              {ordered.map((x) => (
                <CategoryPill key={x.id} name={x.name} colour="other" selected={x.id === categoryId} onClick={() => setCategoryId(x.id)} />
              ))}
            </div>
            {fieldError("categoryId") ? <FieldError id={categoryError}>{fieldError("categoryId")}</FieldError> : null}
          </div>
        ) : null}
        {how === "exchanged" ? (
          <>
            <RowInput label={c.received} placeholder={fmt.money(0)} inputMode="decimal" autoComplete="off" value={receivedText} onChange={(e) => setReceivedText(e.target.value)} error={fieldError("homeReceived") ?? undefined} />
            {loss !== null ? <p className="text-label text-muted" aria-live="polite">{loss > 0 ? c.loss(fmt.money(loss)) : c.noLoss}</p> : null}
          </>
        ) : null}
        <div className="pb-4">
          <Button size="bottom" variant="primary" type="submit" disabled={busy}>
            {busy ? c.saving : c.confirm}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
