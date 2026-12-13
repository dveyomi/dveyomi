import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

type ListRowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: IconName;
  /** A custom leading element instead of `icon`, e.g. a category's tinted icon. */
  lead?: ReactNode;
  /** The › at the end of an interactive row (default true). */
  chevron?: boolean;
  /** Right-hand content, usually <Money /> or a <Badge />. */
  trailing?: ReactNode;
  /** Makes the row a link. */
  href?: string;
  /** With href: a plain link that downloads the file instead of navigating (e.g. an export). */
  download?: boolean;
  /** Makes the row a button (ignored when href is set). */
  onClick?: () => void;
  /** With onClick: the row is a toggle, and this is whether it is on (aria-pressed). */
  pressed?: boolean;
  /** "danger" colours the title for a destructive action, such as deleting an account; "accent" for an add row. */
  tone?: "neutral" | "danger" | "accent";
};

const titleTone = { neutral: "text-text", danger: "text-danger-fg", accent: "font-semibold text-accent-fg" } as const;

export function ListRow({ title, subtitle, icon, lead, chevron = true, trailing, href, download = false, onClick, pressed, tone = "neutral" }: ListRowProps) {
  const interactive = Boolean(href || onClick);
  const content = (
    <>
      {lead ?? (icon ? (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-card-raised text-text">
          <Icon name={icon} />
        </span>
      ) : null)}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`truncate text-body ${titleTone[tone]}`}>{title}</span>
        {subtitle ? <span className="truncate text-caption text-muted">{subtitle}</span> : null}
      </span>
      {trailing ? <span className="shrink-0 text-right text-body text-text">{trailing}</span> : null}
      {interactive && chevron ? (
        <span className="text-muted">
          <Icon name="chevron-right" size="sm" />
        </span>
      ) : null}
    </>
  );
  const row = `flex min-h-17 w-full items-center gap-3 rounded-sm px-2 py-3 text-left ${interactive ? `transition-colors hover:bg-card-raised ${focusRing}` : ""}`;

  if (href && download) {
    return (
      <a href={href} download className={row}>
        {content}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={row}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={pressed} className={row}>
        {content}
      </button>
    );
  }
  return <div className={row}>{content}</div>;
}
