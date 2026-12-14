import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

const tones = {
  neutral: "bg-card-raised text-muted",
  positive: "bg-positive-tint text-positive-fg",
  warning: "bg-warning/15 text-warning-fg",
  danger: "bg-danger/15 text-danger-fg",
} as const;

export type BadgeTone = keyof typeof tones;

export function Badge({ tone, icon, children }: { tone: BadgeTone; icon?: IconName; children: ReactNode }) {
  return (
    <span
      data-badge
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-pill whitespace-nowrap ${icon ? "pr-2.5 pl-2" : "px-2.5"} text-caption font-semibold ${tones[tone]}`}
    >
      {icon ? <Icon name={icon} size="xs" /> : null}
      {children}
    </span>
  );
}
