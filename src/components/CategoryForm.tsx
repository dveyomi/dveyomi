"use client";

import { useI18n } from "@/i18n/client";
import { useState, useTransition } from "react";
import { saveCategoryAction } from "@/app/(app)/budget/actions";
import {
  BottomSheet,
  Button,
  ButtonLink,
  Card,
  Icon,
  iconNames,
  RadioSegments,
  SERIES,
  seriesFill,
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
};

/**
 * New / Edit category (§5.4): the icon follows the name until one is picked,
 * Need or want, and a colour. A new category then opens Edit budget to give it an amount.
 */
export function CategoryForm({ category, suggestedColour }: CategoryFormProps) {
  const { m } = useI18n();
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
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Card className="flex flex-col items-center gap-3">
        <span
          key={icon ?? "none"}
          data-testid="category-preview"
          data-icon={icon ?? ""}
          className={`flex size-20 items-center justify-center rounded-pill text-text motion-safe:animate-pop ${seriesTint(colour)}`}
        >
          {icon ? <Icon name={icon} size="lg" /> : <span className="text-title font-semibold text-muted">?</span>}
        </span>
        <Button variant="ghost" onClick={() => setChoosing(true)}>
          {c.changeIcon}
        </Button>
      </Card>

      <TextField
        label={c.name}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        required
        error={error}
      />

      <RadioSegments
        label={c.kindLabel}
        value={kind}
        onChange={setKind}
        options={[
          { value: "need", label: c.kind.need },
          { value: "want", label: c.kind.want },
        ]}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-caption font-semibold text-muted">{c.colour}</legend>
        <div className="flex flex-wrap gap-1">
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
                className={`size-8 rounded-pill ring-offset-2 ring-offset-bg peer-checked:ring-2 peer-checked:ring-text peer-focus-visible:ring-2 peer-focus-visible:ring-accent-fg ${seriesFill(s)}`}
              />
            </label>
          ))}
        </div>
      </fieldset>

      {category ? (
        <ButtonLink href={`/budget/edit?category=${category.id}`} variant="secondary" icon="edit" fullWidth>
          {c.changeBudget}
        </ButtonLink>
      ) : (
        <p className="text-caption text-muted">{c.budgetHint}</p>
      )}

      <Button type="submit" variant="primary" fullWidth disabled={pending || !name.trim()}>
        {pending ? m.common.saving : category ? m.common.save : c.createCategory}
      </Button>

      <BottomSheet open={choosing} onClose={() => setChoosing(false)} title={c.chooseIcon}>
        <div role="radiogroup" aria-label={c.chooseIcon} className="grid grid-cols-5 gap-2">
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
              className={`flex size-12 items-center justify-center justify-self-center rounded-pill text-text ${focusRing} ${
                icon === n ? seriesTint(colour) + " ring-2 ring-text" : "bg-card-raised"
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
