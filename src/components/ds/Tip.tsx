import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { Icon, type IconName } from "./Icon";

type Props = {
  /** Amber: a heads-up with one action. Info: brand tint, explains a default. Danger: over budget. */
  tone: "amber" | "info" | "danger";
  children: ReactNode;
  /** `inline`: the action ends the sentence, underlined in the tip's ink (C2n's "It’s a different payment"). */
  action?: { label: string; href?: string; onClick?: () => void; inline?: boolean };
  /** Only where the board draws one (A2's weekend line has the info mark): in the tip's ink, first. */
  icon?: IconName;
  /** Info without its edge, 10/12 of padding: a note under a chart or a plan line (B7e, G3). */
  plain?: boolean;
};

const tones = {
  amber: "bg-warning-tint text-warning-fg text-caption px-3 py-2.5",
  danger: "bg-danger-tint text-danger-fg text-label px-3.5 py-3",
  info: "border border-accent-banner-border bg-accent-tint text-accent-tint-ink text-label px-3.5 py-3",
};
const plainInfo = "bg-accent-tint text-accent-tint-ink text-label px-3 py-2.5";

const actionClasses = `${hitArea} shrink-0 text-label font-semibold whitespace-nowrap text-accent-fg ${focusRing}`;

/**
 * DS3 Tip. No icon (R71), unless its board draws one (A2, A7: the board leads, spec order). Its action is a
 * brand text link, 14/600, no pill and no arrow (R69, R70).
 */
export function Tip({ tone, children, action, icon, plain = false }: Props) {
  const look = plain && tone === "info" ? plainInfo : tones[tone];
  if (action?.inline && action.onClick)
    return (
      <div className={`rounded-field ${look}`}>
        <p>
          {children}{" "}
          <button type="button" onClick={action.onClick} className={`${hitArea} font-semibold underline ${focusRing}`}>
            {action.label}
          </button>
        </p>
      </div>
    );
  return (
    <div className={`flex ${icon ? "items-start" : "items-center"} gap-2.5 rounded-field ${look}`}>
      {icon ? <Icon name={icon} size="md" /> : null}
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
