"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { BottomSheet, ChoiceChip, Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { categoryIcon } from "./categoryIcon";
import { FieldError } from "@/components/ds";

/** How many category chips show before "More". */
const SHOWN = 4;

type Kind = "need" | "want";
type CategoryChipsProps = {
  /** The user's categories; shown in name order. */
  categories: { id: string; name: string; kind: Kind }[];
  /** The chosen category id, NEW for a new one, or null. */
  value: string | null;
  onChange: (value: string) => void;
  /** The value that stands for "New category…". */
  newValue: string;
  error?: string | null;
  /** Category ids, most used first: the chips show these before the rest by name. */
  order?: string[];
  /** The category the form picked from the name: shown first, with a "Suggested" tag while chosen. */
  suggested?: string | null;
};

/**
 * Pick a category as chips (§5.7): the first few by name, the chosen one
 * always shown, and More opening every category in Needs and Wants with
 * "New category…". A radiogroup, so arrow keys move between chips.
 */
export function CategoryChips({ categories: given, value, onChange, newValue, error = null, order = [], suggested = null }: CategoryChipsProps) {
  const { m } = useI18n();
  const f = m.expenseForm;
  const labelId = useId();
  const errorId = useId();
  const group = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  /** Set when a choice in More closes it, so focus lands on the chosen chip. */
  const focusChosen = useRef(false);
  const categories = given.toSorted((a, b) => a.name.localeCompare(b.name));
  const rank = (id: string) => (id === suggested ? -1 : order.includes(id) ? order.indexOf(id) : order.length);
  const first = categories.toSorted((a, b) => rank(a.id) - rank(b.id)).slice(0, SHOWN);
  const chosen = categories.find((c) => c.id === value);
  const chips = chosen && !first.includes(chosen) ? [...first.slice(0, SHOWN - 1), chosen] : first;
  const items = [...chips.map((c) => ({ id: c.id, label: c.name, icon: categoryIcon({ icon: null, kind: c.kind, name: c.name }) })), ...(value === newValue ? [{ id: newValue, label: f.newCategory, icon: "plus" as const }] : [])];

  // After choosing in More, focus lands on the chosen chip.
  useEffect(() => {
    if (!focusChosen.current || more) return;
    focusChosen.current = false;
    group.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [value, more]);

  function onKey(e: KeyboardEvent, index: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = items[(index + step + items.length) % items.length];
    onChange(next.id);
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[(index + step + items.length) % items.length]?.focus();
  }

  function pick(id: string) {
    focusChosen.current = true;
    onChange(id);
    setMore(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span id={labelId} className="text-caption font-semibold text-muted">
          {f.category}
        </span>
        {suggested && value === suggested ? (
          <span className="inline-flex items-center gap-1 rounded-pill bg-accent-tint px-2 py-0.5 text-micro font-semibold text-accent-tint-ink">
            <Icon name="idea" size="sm" />
            {f.suggested}
          </span>
        ) : null}
      </div>
      <div
        ref={group}
        role="radiogroup"
        aria-labelledby={labelId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        tabIndex={-1}
        className="flex flex-wrap gap-x-2 gap-y-2.5 rounded-md focus:outline-none"
      >
        {items.map((c, i) => (
          <ChoiceChip
            key={c.id}
            role="radio"
            label={c.label}
            icon={c.icon}
            checked={value === c.id}
            tabIndex={value === c.id || (!items.some((x) => x.id === value) && i === 0) ? 0 : -1}
            onClick={() => onChange(c.id)}
            onKeyDown={(e) => onKey(e, i)}
          />
        ))}
        <ChoiceChip label={f.more} icon="more" onClick={() => setMore(true)} />
      </div>
      {error ? (
        <FieldError id={errorId} announce>
          {error}
        </FieldError>
      ) : null}
      <BottomSheet open={more} onClose={() => setMore(false)} title={f.category}>
        <div className="flex flex-col gap-4">
          {(["need", "want"] as const).map((kind) => {
            const list = categories.filter((c) => c.kind === kind);
            if (list.length === 0) return null;
            return (
              <div key={kind} className="flex flex-col gap-2">
                <span aria-hidden="true" className="text-caption font-semibold text-muted">
                  {kind === "need" ? f.needs : f.wants}
                </span>
                <div role="radiogroup" aria-label={kind === "need" ? f.needs : f.wants} className="flex flex-wrap gap-x-2 gap-y-2.5">
                  {list.map((c) => (
                    <ChoiceChip
                      key={c.id}
                      role="radio"
                      label={c.name}
                      icon={categoryIcon({ icon: null, kind: c.kind, name: c.name })}
                      checked={value === c.id}
                      onClick={() => pick(c.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          <div className="border-t border-border pt-4">
            <button
              type="button"
              onClick={() => pick(newValue)}
              aria-pressed={value === newValue}
              className={`flex h-11 items-center gap-1.5 rounded-pill border border-dashed border-accent-fg bg-accent-tint px-4 text-label font-semibold text-accent-tint-ink ${focusRing}`}
            >
              <Icon name="plus" size="sm" />
              {f.newCategory.replace("…", "")}
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
