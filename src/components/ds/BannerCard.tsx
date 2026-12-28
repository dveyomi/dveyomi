import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { Icon } from "./Icon";
import { hitArea } from "./hitArea";

type Props = {
  /** An `IconCircle`. */
  icon: ReactNode;
  title: string;
  detail: ReactNode;
  /** The word only: no arrow after it (R69), unless `chevron` (H3-1's Open draws one). */
  action: { label: string; href: string; chevron?: boolean };
  /** An amber "Action required" chip above the title, when nothing is decided yet (R21). */
  pill?: ReactNode;
};

/** The banner surface: white, a 1.5 brand-soft border, radius 20, the card shadow (BannerCard, AskCard). */
export const bannerSurface = "rounded-lg border-selected border-accent-banner-border bg-card shadow-card";

/** DS3 Banner card: a white card with a brand-soft border that links somewhere (D1b, H3-1). */
export function BannerCard({ icon, title, detail, action, pill }: Props) {
  return (
    <div data-banner className={`flex items-center gap-3 px-4 py-3.5 ${bannerSurface}`}>
      {icon}
      <div className="flex min-w-0 flex-1 flex-col items-start">
        {pill ? <span className="mb-1.5">{pill}</span> : null}
        <p className="text-row font-semibold">{title}</p>
        <p className="text-caption text-muted">{detail}</p>
      </div>
      <Link href={action.href} className={`${hitArea} flex shrink-0 items-center gap-0.5 text-row font-semibold whitespace-nowrap text-accent-fg ${focusRing}`}>
        {action.label}
        {action.chevron ? <Icon name="chevron-right" size="sm" /> : null}
      </Link>
    </div>
  );
}
