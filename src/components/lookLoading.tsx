"use client";

import type { ReactNode } from "react";
import { Button, ListCard, SegmentedControl, Skeleton } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { formFacts } from "@/lib/formFacts";
import { CategoryForm } from "./CategoryForm";
import { categorySeries, freeColour } from "./categoryIcon";
import { DebtForm } from "./DebtForm";
import { FundForm } from "./FundForm";
import { NameLoading, RowLoading } from "./formLoading";
import { FromAddress, LoadingScreen, idAfter } from "./loadingParts";

/**
 * The forms with an icon, a name and a colour (D4, D7, F4, G5) while they load (R111): the form itself from
 * what the app's frame has loaded, greyed out; shapes before that.
 */

const nothing = () => {};
/** Only read by date sheets, which stay closed while loading. */
const ANY_DAY = "2026-01-01";

const look = (x: { id: string; name: string; colour?: string | null }) => ({ id: x.id, name: x.name, colour: x.colour ?? null });

/** The colour a list shows it in, also with none saved yet. */
const listColour = (all: { id: string; name: string; colour?: string | null }[], id: string) => String(categorySeries(all.map(look)).get(id) ?? 1);

export function NewCategoryLoading() {
  const { m } = useI18n();
  return (
    <LoadingScreen kind="close" title={m.category.newTitle} backHref="/budget">
      <CategoryForm category={null} suggestedColour={freeColour((formFacts()?.categories ?? []).map(look))} />
    </LoadingScreen>
  );
}

export function EditCategoryLoading() {
  const { m } = useI18n();
  const c = m.category;
  const draw = (path: string) => {
    const all = formFacts()?.categories ?? [];
    const category = all.find((x) => x.id === idAfter(path, "budget"));
    const colour = listColour(all, category?.id ?? "");
    return category ? (
      <CategoryForm category={{ ...category, icon: category.icon ?? null, colour }} suggestedColour={colour} budgetUnknown />
    ) : (
      <LookShapes submit={c.saveChanges} kind={
        <div className="flex flex-col gap-2">
          <span className="text-label font-semibold text-muted">{c.kindLabel}</span>
          <SegmentedControl
            label={c.kindLabel}
            size="screen"
            value={"" as string}
            onChange={nothing}
            options={[
              { value: "need", label: c.kind.need },
              { value: "want", label: c.kind.want },
            ]}
          />
        </div>
      } />
    );
  };
  return (
    <LoadingScreen kind="close" title={c.editTitle} backHref="/budget">
      <FromAddress draw={draw} />
    </LoadingScreen>
  );
}

export function NewFundLoading() {
  const { m } = useI18n();
  const facts = formFacts();
  return (
    <LoadingScreen kind="close" title={m.saving.newFund} backHref="/budget?tab=saving">
      <FundForm fund={null} suggestedColour={freeColour((facts?.funds ?? []).map(look))} today={facts?.today ?? ANY_DAY} />
    </LoadingScreen>
  );
}

export function EditFundLoading() {
  const { m } = useI18n();
  const sv = m.saving;
  return (
    <FromAddress
      draw={(path) => {
        const id = idAfter(path, "funds");
        const fund = fundFromFacts(id);
        return (
          <LoadingScreen kind="close" title={sv.editFund} backHref={id ? `/budget/funds/${id}` : "/budget?tab=saving"}>
            {fund ? (
              <FundForm fund={fund} suggestedColour="1" today={formFacts()?.today ?? ANY_DAY} />
            ) : (
              <LookShapes submit={m.category.saveChanges}>
                <ListCard startsWith="row">
                  <RowLoading look="grouped" icon="target" label={sv.targetLabel} />
                  <RowLoading look="grouped" icon="calendar" label={sv.byLabel} />
                </ListCard>
              </LookShapes>
            )}
          </LoadingScreen>
        );
      }}
    />
  );
}

/** A fund as its screen has it, without its history; null when the frame doesn't have it. */
export function fundFromFacts(id: string) {
  const funds = formFacts()?.funds ?? [];
  const f = funds.find((x) => x.id === id);
  if (!f) return null;
  const balancePence = f.balancePence ?? 0;
  const targetPence = f.targetPence ?? null;
  return {
    id,
    name: f.name,
    balancePence,
    targetPence,
    targetDate: f.targetDate ?? null,
    icon: f.icon ?? null,
    colour: listColour(funds, id),
    kind: f.kind ?? ("saving" as const),
    openingPence: 0,
    progressPercent: targetPence ? Math.round((balancePence / targetPence) * 100) : null,
    history: [],
  };
}

export function NewDebtLoading() {
  const { m } = useI18n();
  const facts = formFacts();
  return (
    <LoadingScreen kind="close" title={m.debts.newDebt} backHref="/budget?tab=debts">
      <DebtForm debt={null} suggestedColour={freeColour((facts?.allDebts ?? []).map(look))} today={facts?.today ?? ANY_DAY} rules={[]} />
    </LoadingScreen>
  );
}

export function EditDebtLoading() {
  const { m } = useI18n();
  const d = m.debts;
  return (
    <FromAddress
      draw={(path) => {
        const id = idAfter(path, "debts");
        const debt = debtFromFacts(id);
        return (
          <LoadingScreen kind="close" title={d.editDebt} backHref={id ? `/budget/debts/${id}` : "/budget?tab=debts"}>
            {debt ? (
              <DebtForm debt={debt} suggestedColour="1" today={formFacts()?.today ?? ANY_DAY} rules={[]} />
            ) : (
              <LookShapes submit={m.category.saveChanges}>
                <ListCard startsWith="row">
                  <RowLoading look="grouped" icon="pound" label={d.monthlyRow} />
                  <RowLoading look="grouped" icon="calendar" label={d.payByRow} />
                  <RowLoading look="grouped" icon="repeat" label={d.recurringPayment} />
                </ListCard>
              </LookShapes>
            )}
          </LoadingScreen>
        );
      }}
    />
  );
}

/** A debt as its screen has it, without its payments; null when the frame doesn't have it. */
export function debtFromFacts(id: string) {
  const debts = formFacts()?.allDebts ?? [];
  const debt = debts.find((x) => x.id === id);
  return debt ? { ...debt, colour: listColour(debts, id), payments: [] } : null;
}

/** Before the frame has loaded: the icon, name and colours as shapes, then the form's own rows and button. */
function LookShapes({ submit, kind, children }: { submit: string; kind?: ReactNode; children?: ReactNode }) {
  const { m } = useI18n();
  const c = m.category;
  return (
    <>
      <div className="flex flex-col items-center gap-2">
        <Skeleton shape="circle" height="size-18" />
        <p className="text-caption text-muted">{c.iconHint}</p>
      </div>
      <NameLoading label={c.name} size="full" />
      {kind}
      <div className="flex flex-col gap-2">
        <span className="text-label font-semibold text-muted">{c.colour}</span>
        <div className="flex h-icon-button items-center justify-between">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} shape="circle" height="size-8" />
          ))}
        </div>
      </div>
      {children}
      <div className="mt-auto pt-4 pb-2">
        <Button size="bottom" variant="primary" disabled>
          {submit}
        </Button>
      </div>
    </>
  );
}
