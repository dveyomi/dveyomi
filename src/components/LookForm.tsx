"use client";

import { useState, type ReactNode } from "react";
import { BottomSheet, Button, ColourSwatches, FieldError, IconPicker, ListCard, ScreenHeader, TextInput, Tip, type IconName, type Series } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { CATEGORY_ICONS } from "./categoryIcon";

/** The fund and debt icons first, then the category ones. */
const LOOK_ICONS: IconName[] = [...new Set<IconName>(["savings", "umbrella", "chart-line", "shield", "plane", "chart", "target", "credit-card", "hand-coins", "bank", "wallet", "home", "car", ...CATEGORY_ICONS])];

type Props = {
  title: string;
  onClose: () => void;
  name: string;
  onName: (name: string) => void;
  placeholder: string;
  icon: IconName | null;
  onIcon: (icon: IconName) => void;
  colour: Series;
  onColour: (colour: Series) => void;
  nameError: string | null;
  /** The card of picker rows (Target, By; Left to pay now, Monthly payment…). */
  rows: ReactNode;
  /** The plan under it ("About £50 a month gets you there by June 2027."), in a tip. */
  plan: string | null;
  error: string | null;
  submitLabel: string;
  submitDisabled: boolean;
  onSubmit: () => void;
};

/**
 * F4 New fund and G5 New debt, which mirror New category (D4): Close and the title; the icon picked from
 * the name (tap to change); Name; Colour; a card of picker rows; the plan in a tip; the button at the bottom.
 */
export function LookForm(p: Props) {
  const { m } = useI18n();
  const c = m.category;
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        p.onSubmit();
      }}
    >
      <ScreenHeader kind="close" title={p.title} onClose={p.onClose} />
      <IconPicker
        icon={p.icon}
        colour={p.colour}
        icons={LOOK_ICONS}
        onPick={p.onIcon}
        hint={p.icon ? c.iconHint : c.iconTypeHint}
        changeLabel={c.changeIcon}
        title={c.chooseIcon}
        sheetHint={c.chooseIconHint}
      />
      <label className="flex flex-col gap-2">
        <span className="text-label font-semibold text-muted">{c.name}</span>
        <TextInput
          label={c.name}
          value={p.name}
          onChange={(e) => p.onName(e.target.value)}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          placeholder={p.placeholder}
          required
          aria-invalid={p.nameError ? true : undefined}
        />
        <FieldError announce>{p.nameError}</FieldError>
      </label>
      <ColourSwatches label={c.colour} value={p.colour} onChange={p.onColour} names={c.colours} />
      <ListCard startsWith="row">{p.rows}</ListCard>
      {p.plan ? (
        <Tip tone="info" plain>
          {p.plan}
        </Tip>
      ) : null}
      <FieldError announce>{p.error}</FieldError>
      <div className="mt-auto pt-4 pb-2">
        <Button type="submit" size="bottom" variant="primary" disabled={p.submitDisabled}>
          {p.submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** A picker row's amount sheet: one field, then Done (F4's Target, G5's Left to pay now and Monthly payment). */
export function AmountSheet({ title, value, onDone, onClose, error }: { title: string; value: string; onDone: (text: string) => void; onClose: () => void; error?: string }) {
  const { m, fmt } = useI18n();
  const [text, setText] = useState(value);
  return (
    <BottomSheet open title={title} onClose={onClose} dismiss="none">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          onDone(text);
        }}
      >
        <TextInput label={title} inputMode="decimal" autoComplete="off" autoFocus value={text} placeholder={fmt.moneyTrim(0)} onChange={(e) => setText(e.target.value)} error={error} />
        <Button type="submit" size="bottom" variant="primary">
          {m.common.done}
        </Button>
      </form>
    </BottomSheet>
  );
}
