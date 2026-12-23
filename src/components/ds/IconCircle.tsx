import { categoryInk, categoryTint } from "./categoryInk";
import { Icon, type IconName } from "./Icon";
import type { Series } from "./series";

/**
 * A category's colour slot, the brand (Spending money, a banner), sky (a trip), positive (money still
 * yours: H4-8's cash), neutral (Fill grey: a fund's money in and out, F3), or working: brand-filled while something is being read (C12).
 */
export type CircleTone = Series | "brand" | "sky" | "positive" | "working" | "neutral";

const sizes = {
  // 40 in every list; 48 only in a detail header; 28 only inside the small trip-money cards (R59).
  md: "size-icon-circle",
  lg: "size-icon-circle-lg",
  sm: "size-icon-circle-sm",
  // 56 only at the top of an empty state (D11, D12).
  xl: "size-14",
  // 72 only on an empty page with no card (H1-1).
  "2xl": "size-18",
};

function look(tone: CircleTone): string {
  if (tone === "brand") return "bg-accent-tint text-accent-tint-ink";
  if (tone === "sky") return "bg-sky-tint text-sky-ink";
  if (tone === "positive") return "bg-positive-tint text-positive-fg";
  if (tone === "working") return "bg-accent text-accent-ink";
  if (tone === "neutral") return "bg-card-raised text-muted";
  return `${categoryTint(tone)} ${categoryInk(tone)}`;
}

/** DS3 icon circle: the tint and ink pair of a category (or brand, or sky), with its icon in the middle. */
/** `glyph` sets the icon where a board draws it another size (A6's 22 in a 48). */
export function IconCircle({ icon, tone, size = "md", glyph }: { icon: IconName; tone: CircleTone; size?: keyof typeof sizes; glyph?: "setting" }) {
  return (
    <span aria-hidden="true" data-drawn={typeof tone === "number" ? "category" : undefined} className={`inline-flex shrink-0 items-center justify-center rounded-pill ${sizes[size]} ${look(tone)}`}>
      <Icon name={icon} size={glyph ?? (size === "sm" ? "xs" : size === "xl" ? "empty" : size === "2xl" ? "page" : "md")} />
    </span>
  );
}
