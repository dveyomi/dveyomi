import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

type Props = { icon: IconName; children: ReactNode } & (
  | { href: string; onClick?: undefined; label?: undefined; menu?: undefined }
  /** A button that opens a sheet (A1's language): `label` names it, `menu` puts a chevron after the words. */
  | { href?: undefined; onClick: () => void; label?: string; menu?: boolean }
);

const look = `press inline-flex h-icon-button shrink-0 items-center gap-1.5 rounded-pill bg-card-raised pr-3.5 pl-3 text-row font-semibold whitespace-nowrap text-text ${focusRing}`;

/** DS4 a tab header's labelled action (B1 Trips): a 44 grey pill, icon then label (16/600). */
export function HeaderButton({ href, icon, children, onClick, label, menu }: Props) {
  if (href === undefined)
    return (
      <button type="button" onClick={onClick} aria-label={label} aria-haspopup={menu ? "dialog" : undefined} className={look}>
        <Icon name={icon} size="sm" />
        {children}
        {menu ? <Icon name="chevron-down" size="xs" /> : null}
      </button>
    );
  return (
    <Link href={href} className={look}>
      <Icon name={icon} size="sm" />
      {children}
    </Link>
  );
}
