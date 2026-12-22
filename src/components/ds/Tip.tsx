import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";

type Props = {
  /** Amber: a heads-up with one action. Info: brand tint, explains a default. Danger: over budget. */
  tone: "amber" | "info" | "danger";
  children: ReactNode;
  /** `inline`: the action ends the sentence, underlined in the tip's ink (C2n's "It’s a different payment"). */
  action?: { label: string; href?: string; onClick?: () => void; inline?: boolean };
};

const tones = {
  amber: "bg-warning-tint text-warning-fg text-caption px-3 py-2.5",
  danger: "bg-danger-tint text-danger-fg text-label px-3.5 py-3",
  info: "border border-accent-soft bg-accent-tint text-accent-tint-ink text-label px-3.5 py-3",
};

const actionClasses = `${hitArea} shrink-0 text-label font-semibold whitespace-nowrap text-accent-fg ${focusRing}`;

/** DS3 Tip. No icon (R71). Its action is a brand text link, 14/600, no pill and no arrow (R69, R70). */
export function Tip({ tone, children, action }: Props) {
  if (action?.inline && action.onClick)
    return (
      <div className={`rounded-field ${tones[tone]}`}>
        <p>
          {children}{" "}
          <button type="button" onClick={action.onClick} className={`${hitArea} font-semibold underline ${focusRing}`}>
            {action.label}
          </button>
        </p>
      </div>
    );
  return (
    <div className={`flex items-center gap-2.5 rounded-field ${tones[tone]}`}>
      <p className="min-w-0 flex-1">{children}</p>
      {action?.href !== undefined ? (
        <Link href={action.href} className={actionClasses}>
          {action.label}
        </Link>
      ) : action ? (
        <button type="button" onClick={action.onClick} className={actionClasses}>
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
