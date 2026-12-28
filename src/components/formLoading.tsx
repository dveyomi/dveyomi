"use client";

import type { ReactNode } from "react";
import { AmountHero, CategoryPill, Icon, Skeleton, TextInput, type IconName } from "@/components/ds";

/** The parts of a form while it loads (R111): the real label, with what is known or a shape in the field's place. */

const nothing = () => {};

/** The big amount: known, an empty form's placeholder, or a shape as tall. */
export function AmountLoading({ size, value, symbol, placeholder, caption }: { size: "form" | "detail"; value?: string; symbol?: string; placeholder?: string; caption?: string }) {
  if (value !== undefined || placeholder !== undefined) {
    return <AmountHero label="" size={size} value={value ?? ""} symbol={symbol} placeholder={placeholder} caption={caption} onChange={nothing} />;
  }
  return (
    <div className="flex flex-col items-center">
      <span className={`flex items-center ${size === "form" ? "text-amount" : "text-hero"}`}>
        <span>{"\u00a0"}</span>
        <Skeleton shape="block" width="w-30" height="h-8.5" radius="field" />
      </span>
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="text-label font-semibold text-muted">{children}</span>;
}

/** Name over its field: known, empty with its hint, or a shape inside the field. */
export function NameLoading({ label, value, placeholder, size = "row" }: { label: string; value?: string; placeholder?: string; size?: "row" | "full" }) {
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel>{label}</FieldLabel>
      {value !== undefined || placeholder !== undefined ? (
        <TextInput size={size} label={label} value={value ?? ""} placeholder={placeholder} readOnly />
      ) : (
        <div className={`flex items-center rounded-field border border-border-field bg-card px-3.5 ${size === "row" ? "h-picker" : "h-input"}`}>
          <Skeleton shape="line" width="w-28" height="h-3.5" />
        </div>
      )}
    </div>
  );
}

/** Category (or fund) pills: the chosen one when known, outlines for the others, then the real last one ("More"). */
export function PillsLoading({ label, chosen, last }: { label: string; chosen?: { name: string; icon: IconName }; last: { name: string; icon: IconName } }) {
  const widths = chosen ? ["w-20", "w-16", "w-20"] : ["w-20", "w-16", "w-20", "w-16"];
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel>{label}</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {chosen ? <CategoryPill name={chosen.name} icon={chosen.icon} selected onClick={nothing} /> : null}
        {widths.map((w, i) => (
          <span key={i} className="flex h-pill items-center rounded-pill border border-border-control bg-card px-3.5">
            <Skeleton shape="line" width={w} height="h-3" />
          </span>
        ))}
        <CategoryPill name={last.name} icon={last.icon} onClick={nothing} />
      </div>
    </div>
  );
}

/** Note: what is in it, if anything, isn't known yet. */
export function NoteLoading() {
  return (
    <div className="flex h-picker items-center rounded-field border border-border-field bg-card px-3.5">
      <Skeleton shape="line" width="w-20" height="h-3.5" />
    </div>
  );
}

/** A picker row: its icon and label, then its value when known, or a shape. */
export function RowLoading({ icon, label, value, look = "field" }: { icon: IconName; label: string; value?: string; look?: "field" | "joined" | "grouped" }) {
  const box = look === "field" ? "rounded-field border border-border-field bg-card px-3.5" : "border-b border-border last:border-b-0";
  return (
    <div className={`flex h-picker items-center gap-2 text-row ${box}`}>
      <span className="flex min-w-0 flex-1 items-center gap-2 text-muted">
        <Icon name={icon} size={look === "grouped" ? "md" : "sm"} />
        <span className={`truncate ${look === "grouped" ? "text-text" : ""}`}>{label}</span>
      </span>
      {value !== undefined ? <span className={`truncate ${look === "grouped" ? "text-muted" : "font-medium text-text"}`}>{value}</span> : <Skeleton shape="line" width="w-22" height="h-3.5" />}
      <span className="text-muted-2">
        <Icon name="chevron-right" size="sm" />
      </span>
    </div>
  );
}
