import Link from "next/link";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

const glyphs = { back: "chevron-left", close: "close", more: "more", plus: "plus" } as const satisfies Record<string, IconName>;

type Props = { icon: keyof typeof glyphs; label: string } & ({ onClick: () => void; href?: undefined } | { href: string; onClick?: undefined });

const classes = `inline-flex size-icon-button shrink-0 items-center justify-center rounded-pill bg-card-raised text-text ${focusRing}`;

/** DS2 icon button: 44 round, Fill grey. Back on pushed screens, Close on forms and sheets, ⋯ for a screen's options. */
export function IconButton({ icon, label, onClick, href }: Props) {
  const glyph = <Icon name={glyphs[icon]} />;
  if (href !== undefined) {
    return (
      <Link href={href} aria-label={label} className={classes}>
        {glyph}
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} onClick={onClick} className={classes}>
      {glyph}
    </button>
  );
}
