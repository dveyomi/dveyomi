"use client";

import type { RefObject } from "react";
import { useI18n } from "@/i18n/client";
import { CategoryPill, FieldError, Icon, TwoLinePills } from "@/components/ds";
import type { Suggestion } from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { useCategoryLook } from "./CategoryLooks";
import type { Category } from "./expenseFormLogic";

/** A category as a pill, with its icon. */
export function CategoryChoicePill({ category, selected, onClick }: { category: Category; selected: boolean; onClick: () => void }) {
  const look = useCategoryLook(category.id);
  return <CategoryPill name={category.name} icon={look?.icon ?? "tag"} selected={selected} onClick={onClick} />;
}

export type NewCategory = { name: string; kind: Kind };

/** Category: up to four pills on two lines (R43), New category while one is being made, More; then why it was suggested. */
export function CategoryField({
  labelId,
  groupRef,
  pills,
  chosenId,
  newCategory,
  suggestion,
  suggestedName,
  name,
  error,
  onChoose,
  onMore,
}: {
  labelId: string;
  groupRef: RefObject<HTMLDivElement | null>;
  pills: Category[];
  chosenId: string | null;
  newCategory: NewCategory | null;
  suggestion: Suggestion | null;
  suggestedName: string | undefined;
  name: string;
  error: string | undefined;
  onChoose: (id: string) => void;
  onMore: () => void;
}) {
  const f = useI18n().m.expenseForm;
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-label font-semibold text-muted">
        {f.category}
      </span>
      <div ref={groupRef} role="group" aria-labelledby={labelId} tabIndex={-1} className="relative flex flex-wrap gap-2 rounded-field outline-none">
        <TwoLinePills
          pills={[
            ...pills.map((c) => ({
              id: c.id,
              name: c.name,
              keep: c.id === chosenId || c.id === suggestion?.categoryId,
              pill: <CategoryChoicePill category={c} selected={!newCategory && c.id === chosenId} onClick={() => onChoose(c.id)} />,
            })),
            ...(newCategory ? [{ id: "new", name: f.newCategoryShort, keep: true, pill: <CategoryPill name={f.newCategoryShort} icon="plus" selected onClick={onMore} /> }] : []),
          ]}
          lastName={f.more}
          last={<CategoryPill name={f.more} icon="more" onClick={onMore} />}
        />
      </div>
      {suggestion && suggestedName ? (
        <p className="flex items-center gap-1.5 text-caption text-accent-fg">
          <Icon name="history" size="sm" />
          {suggestion.why === "history" ? f.suggestedHistory(suggestedName, name.trim()) : f.suggestedWord(suggestion.word)}
        </p>
      ) : null}
      <FieldError announce>{error}</FieldError>
    </div>
  );
}
