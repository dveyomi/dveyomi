import Link from "next/link";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { Icon, type IconName } from "./Icon";

type Props = {
  name: string;
  /** Left out on a filter chip (B5). */
  icon?: IconName;
  /** Ink (the default): the icon in the pill's own text colour (C2, B10, E8). Brand: a brand icon. */
  colour?: "brand" | "ink";
  /** "+ New category" (C7): a dashed brand outline, brand text. */
  add?: boolean;
  /** A trip's flag in the icon spot (C10 "Or towards a trip"), in place of an icon. */
  flag?: string;
} & (
  | { selected: boolean; onClick: () => void; href?: undefined }
  /** An action pill (More, E8): a plain button, not a toggle. */
  | { selected?: undefined; onClick: () => void; href?: undefined }
  /** A suggestion that opens a form ("+ Council tax", E5): a link, never selected. */
  | { href: string; selected?: undefined; onClick?: undefined }
);

/**
 * DS2 Category pill: 40 tall, white with the light Control border, the category's icon on the left.
 * Selected = brand tint, brand border, brand-dark text. The name is in full (R97). A pill that can be
 * selected keeps room for its bold name, so tapping one never moves the pills after it.
 */
export function CategoryPill({ name, icon, colour = "ink", selected, onClick, href, add = false, flag }: Props) {
  const shape = `${hitArea} press inline-flex h-pill max-w-full shrink-0 items-center gap-1.5 rounded-pill border px-3.5 text-label whitespace-nowrap ${focusRing}`;
  const content = (
    <>
      {flag ? (
        <span data-flag aria-hidden="true" className="text-label">
          {flag}
        </span>
      ) : icon ? (
        <span className={colour === "brand" ? "text-accent-fg" : undefined}>
          <Icon name={icon} size="sm" />
        </span>
      ) : null}
      <span
        data-name={name}
        className={`truncate ${selected === undefined ? "" : "keep-bold-width text-center"}`}
      >
        {name}
      </span>
    </>
  );
  if (href !== undefined) {
    return (
      <Link href={href} className={`${shape} border-border-control bg-card font-medium text-text`}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`${shape} ${add ? "border-dashed border-accent-fg bg-card font-semibold text-accent-fg" : selected ? "border-accent-selected bg-accent-tint font-semibold text-accent-tint-ink" : "border-border-control bg-card text-text"}`}
    >
      {content}
    </button>
  );
}
