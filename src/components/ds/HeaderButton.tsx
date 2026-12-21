import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

/** DS4 a tab header's labelled action (B1 Trips): a 44 grey pill, icon then label (15/600). */
export function HeaderButton({ href, icon, children }: { href: string; icon: IconName; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`inline-flex h-icon-button shrink-0 items-center gap-1.5 rounded-pill bg-card-raised pr-3.5 pl-3 text-row font-semibold whitespace-nowrap text-text ${focusRing}`}
    >
      <Icon name={icon} size="sm" />
      {children}
    </Link>
  );
}
