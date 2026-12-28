import Link from "next/link";
import type { ComponentProps } from "react";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

const glyphs = { back: "chevron-left", forward: "chevron-right", close: "close", more: "more", plus: "plus" } as const satisfies Record<string, IconName>;

type Props = { icon: keyof typeof glyphs; label: string; disabled?: boolean; /** "brand": the filled + that adds on a pushed screen (E1). */ tone?: "fill" | "brand" | "plain" } & ({ onClick: () => void; href?: undefined; onNavigate?: undefined } | { href: string; onClick?: undefined; /** Called as the link is followed inside the app; preventDefault to go there yourself. */ onNavigate?: ComponentProps<typeof Link>["onNavigate"] });

const base = `press inline-flex size-icon-button shrink-0 items-center justify-center rounded-pill disabled:text-muted-2 ${focusRing}`;
const tones = { fill: "bg-card-raised text-text", brand: "bg-accent text-accent-ink", plain: "text-text" };

/** DS2 icon button: 44 round, Fill grey (or "plain", no fill: the period arrows, B1). Back on pushed screens, Close on forms and sheets, ⋯ for a screen's options. */
export function IconButton({ icon, label, onClick, href, onNavigate, disabled, tone = "fill" }: Props) {
  const glyph = <Icon name={glyphs[icon]} />;
  const classes = `${base} ${tones[tone]}`;
  if (href !== undefined) {
    return (
      <Link href={href} onNavigate={onNavigate} aria-label={label} className={classes}>
        {glyph}
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className={classes}>
      {glyph}
    </button>
  );
}
