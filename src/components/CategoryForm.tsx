"use client";

import { useI18n } from "@/i18n/client";
import { useState, useTransition } from "react";
import { saveCategoryAction } from "@/app/(app)/budget/actions";
import Link from "next/link";
import {
  BottomSheet,
  Button,
  Icon,
  iconNames,
  RadioSegments,
  SERIES,
  seriesFill,
  seriesInk,
  seriesTint,
  TextField,
  type IconName,
  type Series,
} from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { CATEGORY_ICONS, categoryIcon, parseColour, suggestIcon } from "./categoryIcon";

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
  const [choosing, setChoosing] = useState(false);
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
      <div className="flex flex-col items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setChoosing(true)}
          aria-label={c.changeIcon}
          className={`relative rounded-pill ${focusRing}`}
        >
          <span
            key={icon ?? "none"}
            data-testid="category-preview"
            data-icon={icon ?? ""}
            className={`flex size-18 items-center justify-center rounded-pill motion-safe:animate-pop ${seriesTint(colour)} ${seriesInk(colour)}`}
          >
            {icon ? <Icon name={icon} size="xl" /> : <span className="text-title font-semibold text-muted">?</span>}
          </span>
          <span aria-hidden="true" className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-pill bg-card text-text shadow-pill">
            <Icon name="edit" size="xs" />
          </span>
        </button>
        <p className="text-caption text-muted">{c.iconHint}</p>
      </div>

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

      <fieldset className="flex flex-col">
        <legend className="mb-2 text-caption font-semibold text-muted">{c.colour}</legend>
        <div className="-mx-2 flex justify-between">
          {SERIES.map((s) => (
            <label key={s} className={`relative flex size-11 cursor-pointer items-center justify-center rounded-pill ${focusRing}`}>
              <input
                type="radio"
                name="colour"
                className="peer sr-only"
                checked={colour === s}
                onChange={() => setColour(s)}
                aria-label={c.colours[s]}
              />
              <span
                aria-hidden="true"
                className={`flex size-7 items-center justify-center rounded-pill text-card ring-offset-2 ring-offset-bg peer-checked:ring-2 peer-checked:ring-current peer-focus-visible:ring-2 peer-focus-visible:ring-accent-fg ${seriesFill(s)} ${seriesInk(s)}`}
              >
                {colour === s ? (
                  <span className="text-card">
                    <Icon name="check" size="xs" />
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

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

      <BottomSheet open={choosing} onClose={() => setChoosing(false)} title={c.chooseIcon}>
        <p className="mb-3 text-caption text-muted">{c.chooseIconHint}</p>
        <div role="radiogroup" aria-label={c.chooseIcon} className="grid grid-cols-6 gap-2">
          {CATEGORY_ICONS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={icon === n}
              aria-label={n}
              onClick={() => {
                setPicked(n);
                setChoosing(false);
              }}
              className={`flex size-12 items-center justify-center justify-self-center rounded-pill ${focusRing} ${
                icon === n ? `${seriesTint(colour)} ${seriesInk(colour)} ring-2 ring-current` : "bg-card-raised text-text"
              }`}
            >
              <Icon name={n} />
            </button>
          ))}
        </div>
      </BottomSheet>
    </form>
  );
}
