"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { saveCategoryAction } from "@/app/(app)/budget/actions";
import { Button, ColourSwatches, FieldError, Icon, IconPicker, ScreenHeader, SegmentedControl, Skeleton, TextInput, type IconName, type Series } from "@/components/ds";
import { iconNames } from "@/components/ds/Icon";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { CATEGORY_ICONS, categoryIcon, parseColour, suggestIcon } from "./categoryIcon";

type Kind = "need" | "want";
type CategoryFormProps = {
  /** The category being edited, or null for a new one. */
  category: { id: string; name: string; kind: Kind; icon: string | null; colour: string | null } | null;
  /** A colour no other category uses yet, for a new one (or one with none saved). */
  suggestedColour: string;
  /** Editing: its budget this period (null with none). */
  budgetPence?: number | null;
  /** While it loads (R111): the budget is a shape, never £0. */
  budgetUnknown?: boolean;
  /** Where Close goes. */
  closeHref?: string;
};

/**
 * New / Edit category (D4–D7): Close and the title; a round icon that follows the name until one is
 * picked (tap it to choose); the name, Need or want, a colour, and Budget each period; then Create
 * category or Save changes at the bottom.
 */
export function CategoryForm({ category, suggestedColour, budgetPence = null, budgetUnknown, closeHref = "/budget" }: CategoryFormProps) {
  const { m, fmt } = useI18n();
  const c = m.category;
  const initialBudget = budgetPence === null ? "" : fmt.moneyTrim(budgetPence);
  const [name, setName] = useState(category?.name ?? "");
  const [kind, setKind] = useState<Kind>(category?.kind ?? "want");
  const [picked, setPicked] = useState<IconName | null>(iconNames.find((n) => n === category?.icon) ?? null);
  const [colour, setColour] = useState<Series>(parseColour(category?.colour) ?? parseColour(suggestedColour) ?? 1);
  const [budget, setBudget] = useState(initialBudget);
  const [error, setError] = useState<string | null>(null);
  const [pending, startPending] = useTransition();
  const icon: IconName | null = picked ?? suggestIcon(name) ?? (name.trim() ? categoryIcon({ icon: null, kind, name }) : null);
  const budgetValue = budget.trim() === "" ? null : fmt.parseOptional(budget);
  const budgetBad = budget.trim() !== "" && (budgetValue === null || budgetValue < 0);
  const changed =
    !category ||
    name !== category.name ||
    kind !== category.kind ||
    picked !== (iconNames.find((n) => n === category.icon) ?? null) ||
    String(colour) !== (category.colour ?? suggestedColour) ||
    budget !== initialBudget;

  function save() {
    startPending(async () => {
      const result = await saveCategoryAction(category?.id ?? null, { name, kind, icon, colour: String(colour), budgetPence: budgetValue });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <ScreenHeader kind="close" title={category ? c.editTitle : c.newTitle} backHref={closeHref} />

      <IconPicker
        icon={icon}
        colour={colour}
        icons={CATEGORY_ICONS}
        onPick={setPicked}
        hint={icon ? c.iconHint : c.iconTypeHint}
        changeLabel={c.changeIcon}
        title={c.chooseIcon}
        sheetHint={c.chooseIconHint}
      />

      <label className="flex flex-col gap-2">
        <span className="text-label font-semibold text-muted">{c.name}</span>
        <TextInput
          label={c.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          placeholder={c.namePlaceholder}
          required
          aria-invalid={error ? true : undefined}
        />
        <FieldError announce>{error}</FieldError>
      </label>

      <div className="flex flex-col gap-2">
        <span aria-hidden="true" className="text-label font-semibold text-muted">
          {c.kindLabel}
        </span>
        <SegmentedControl
          label={c.kindLabel}
          size="screen"
          value={kind}
          onChange={setKind}
          options={[
            { value: "need", label: c.kind.need },
            { value: "want", label: c.kind.want },
          ]}
        />
      </div>

      <ColourSwatches label={c.colour} value={colour} onChange={setColour} names={c.colours} />

      <BudgetField value={budget} onChange={setBudget} bad={budgetBad} unknown={budgetUnknown} hint={category ? c.budgetEachHint : c.budgetOptional} />

      <div className="mt-auto pt-4 pb-2">
        <Button type="submit" size="bottom" variant="primary" disabled={pending || !name.trim() || budgetBad || !changed}>
          {pending ? m.common.saving : category ? c.saveChanges : c.createCategory}
        </Button>
      </div>
    </form>
  );
}

/** Budget amount: its label inside the field, then the amount, or a shape while it isn't known. */
function BudgetField({ value, onChange, bad, unknown = false, hint }: { value: string; onChange: (value: string) => void; bad: boolean; unknown?: boolean; hint: string }) {
  const { m, fmt } = useI18n();
  const c = m.category;
  const label = (
    <>
      <Icon name="gauge" size="sm" />
      {c.budgetEach}
    </>
  );
  return (
    <div className="flex flex-col gap-1.5">
      {unknown ? (
        <div className="flex h-input items-center justify-between gap-2 rounded-field border border-border-field bg-card px-3.5">
          <span className="flex min-w-0 items-center gap-2 text-row text-muted">{label}</span>
          <Skeleton shape="line" width="w-14" height="h-3.5" />
        </div>
      ) : (
        <TextInput
          label={c.budgetEach}
          leading={label}
          align="end"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={fmt.moneyTrim(0)}
          error={bad ? m.validation.amountOptional[fmt.currency] : undefined}
        />
      )}
      <p className="text-caption text-muted">{hint}</p>
    </div>
  );
}
