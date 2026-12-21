"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { closeCashAction } from "@/app/(app)/expenses/cash/actions";
import { AmountInput, BottomSheet, Button, RadioCards, Select } from "@/components/ui";
import { formatLocal } from "@/lib/cashCurrency";
import type { CashPot } from "@/lib/data/cash";
import type { Kind } from "@/lib/validation/budgetEdit";
import { validateCloseCash, type CloseCashField } from "@/lib/validation/cash";
import { FormError } from "@/components/ds";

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
 * nothing). Nothing is asked at a trip's end; this is only opened by hand.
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

  const received = fmt.parseOptional(receivedText);
  const loss = how === "exchanged" && received !== null && receivedText.trim() !== "" ? pot.leftHome - received : null;
  const byKind = (kind: Kind) => categories.filter((x) => x.kind === kind).map((x) => ({ value: x.id, label: x.name }));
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
    <BottomSheet open={open} onClose={onClose} title={c.leftoverTitle(pot.currency)} dismiss="none">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="text-body text-muted">{c.leftoverBody(formatLocal(pot.leftLocal, pot.currency, locale), fmt.money(pot.leftHome))}</p>
        {error && (!error.field || error.field === "how") ? (
          <FormError>
            {error.message}
          </FormError>
        ) : null}
        <RadioCards
          label={c.leftoverChoice}
          value={how}
          onChange={(v) => {
            setHow(v);
            setError(null);
          }}
          options={[
            { value: "spent", title: c.spentIt, description: c.spentItHint },
            { value: "exchanged", title: c.exchangedIt, description: c.exchangedItHint },
          ]}
        />
        {how ? (
          <Select
            label={c.category}
            placeholder={c.chooseCategory}
            options={[]}
            groups={[
              { label: m.expenseForm.needs, options: byKind("need") },
              { label: m.expenseForm.wants, options: byKind("want") },
            ]}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            error={fieldError("categoryId")}
          />
        ) : null}
        {how === "exchanged" ? (
          <>
            <AmountInput label={c.received} allowZero value={receivedText} onChange={setReceivedText} error={fieldError("homeReceived")} />
            {loss !== null ? <p className="text-body text-muted" aria-live="polite">{loss > 0 ? c.loss(fmt.money(loss)) : c.noLoss}</p> : null}
          </>
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {c.cancel}
          </Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? c.saving : c.done}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
