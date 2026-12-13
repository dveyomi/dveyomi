"use client";

import { useI18n } from "@/i18n/client";
import { useState, useTransition } from "react";
import { saveCategoryAction } from "@/app/(app)/budget/actions";
import Link from "next/link";
import { Button, Icon, iconNames, RadioSegments, TextField, type IconName, type Series } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { categoryIcon, parseColour, suggestIcon } from "./categoryIcon";
import { ColourSwatches, IconPreviewPicker } from "./LookPickers";

type Kind = "need" | "want";
type CategoryFormProps = {
  /** The category being edited, or null for a new one. */
  category: { id: string; name: string; kind: Kind; icon: string | null; colour: string | null } | null;
  /** A colour no other category uses yet, for a new one (or one with none saved). */
  suggestedColour: string;
  /** Editing: its budget this period, shown on the Budget each period row (null with none). */
  budgetPence?: number | null;
};

/**
 * New / Edit category (§5.4): a round icon that follows the name until one is
 * picked (tap it to choose), the name, Need or want and a colour; editing adds
 * a Budget each period row. A new category then opens Edit budget to give it an amount.
 */
export function CategoryForm({ category, suggestedColour, budgetPence = null }: CategoryFormProps) {
  const { m, fmt } = useI18n();
  const c = m.category;
  const [name, setName] = useState(category?.name ?? "");
  const [kind, setKind] = useState<Kind>(category?.kind ?? "want");
  const [picked, setPicked] = useState<IconName | null>(iconNames.find((n) => n === category?.icon) ?? null);
  const [colour, setColour] = useState<Series>(parseColour(category?.colour) ?? parseColour(suggestedColour) ?? 1);
  const [error, setError] = useState<string | null>(null);
  const [pending, startPending] = useTransition();
  const icon: IconName | null = picked ?? suggestIcon(name) ?? (name.trim() ? categoryIcon({ icon: null, kind, name }) : null);

  function save() {
    startPending(async () => {
      const result = await saveCategoryAction(category?.id ?? null, { name, kind, icon, colour: String(colour) });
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
      <IconPreviewPicker
        icon={icon}
        colour={colour}
        onPick={setPicked}
        hint={c.iconHint}
        changeLabel={c.changeIcon}
        chooseLabel={c.chooseIcon}
        chooseHint={c.chooseIconHint}
        testId="category-preview"
      />

      <TextField
        label={c.name}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        placeholder={c.namePlaceholder}
        required
        error={error}
      />

      <RadioSegments
        label={c.kindLabel}
        showLabel
        value={kind}
        onChange={setKind}
        options={[
          { value: "need", label: c.kind.need },
          { value: "want", label: c.kind.want },
        ]}
      />

      <ColourSwatches value={colour} onChange={setColour} label={c.colour} />

      {category ? (
        <div className="flex flex-col gap-1.5">
          <Link
            href={`/budget/edit?category=${category.id}`}
            className={`flex min-h-12 items-center gap-3 rounded-md border border-border-field bg-card px-3.5 text-row ${focusRing}`}
          >
            <span className="flex items-center gap-2 text-muted">
              <Icon name="gauge" size="sm" />
              {c.budgetEach}
            </span>
            <span className="ml-auto flex items-center gap-1 font-semibold text-text">
              {budgetPence === null ? c.none : fmt.moneyTrim(budgetPence)}
              <span className="text-muted">
                <Icon name="chevron-right" size="sm" />
              </span>
            </span>
          </Link>
          <p className="px-1 text-caption text-muted">{c.budgetEachHint}</p>
        </div>
      ) : (
        <p className="text-caption text-muted">{c.budgetHint}</p>
      )}

      <div className="mt-auto pt-4">
        <Button type="submit" variant="primary" size="lg" fullWidth disabled={pending || !name.trim()}>
          {pending ? m.common.saving : category ? c.saveChanges : c.createCategory}
        </Button>
      </div>

    </form>
  );
}
