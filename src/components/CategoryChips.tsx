"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { BottomSheet, Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { categoryIcon } from "./categoryIcon";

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
};

/**
 * Pick a category as chips (§5.7): the first few by name, the chosen one
 * always shown, and More opening every category in Needs and Wants with
 * "New category…". A radiogroup, so arrow keys move between chips.
 */
export function CategoryChips({ categories: given, value, onChange, newValue, error = null }: CategoryChipsProps) {
  const { m } = useI18n();
  const f = m.expenseForm;
  const labelId = useId();
  const errorId = useId();
  const group = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  /** Set when a choice in More closes it, so focus lands on the chosen chip. */
  const focusChosen = useRef(false);
  const categories = given.toSorted((a, b) => a.name.localeCompare(b.name));
  const first = categories.slice(0, SHOWN);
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

  const chip = (selected: boolean) =>
    `flex min-h-11 items-center gap-1.5 rounded-pill border px-3 text-body font-semibold transition-colors ${focusRing} ${
      selected ? "border-accent-fg bg-accent text-accent-ink" : "border-border bg-card text-text hover:bg-card-raised"
    }`;

  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-caption font-semibold text-muted">
        {f.category}
      </span>
      <div
        ref={group}
        role="radiogroup"
        aria-labelledby={labelId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        tabIndex={-1}
        className="flex flex-wrap gap-2 rounded-md focus:outline-none"
      >
        {items.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            tabIndex={value === c.id || (!items.some((x) => x.id === value) && i === 0) ? 0 : -1}
            onClick={() => onChange(c.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={chip(value === c.id)}
          >
            <Icon name={c.icon} size="sm" />
            {c.label}
          </button>
        ))}
        <button type="button" onClick={() => setMore(true)} className={chip(false)}>
          <Icon name="more" size="sm" />
          {f.more}
        </button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-caption text-danger-fg">
          {error}
        </p>
      ) : null}
      <BottomSheet open={more} onClose={() => setMore(false)} title={f.allCategories}>
        <div className="flex flex-col gap-4">
          {(["need", "want"] as const).map((kind) => {
            const list = categories.filter((c) => c.kind === kind);
            if (list.length === 0) return null;
            return (
              <div key={kind} role="radiogroup" aria-label={kind === "need" ? f.needs : f.wants} className="flex flex-col gap-1">
                <span aria-hidden="true" className="text-caption font-semibold text-muted">
                  {kind === "need" ? f.needs : f.wants}
                </span>
                {list.map((c) => (
                  <SheetChoice key={c.id} label={c.name} checked={value === c.id} onPick={() => pick(c.id)} />
                ))}
              </div>
            );
          })}
          <SheetChoice label={f.newCategory} checked={value === newValue} onPick={() => pick(newValue)} />
        </div>
      </BottomSheet>
    </div>
  );
}

function SheetChoice({ label, checked, onPick }: { label: string; checked: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onPick}
      className={`flex min-h-12 items-center justify-between gap-3 rounded-md px-2 text-left text-body text-text hover:bg-card-raised ${focusRing}`}
    >
      {label}
      {checked ? (
        <span className="text-accent-fg">
          <Icon name="check" />
        </span>
      ) : null}
    </button>
  );
}
