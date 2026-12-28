import { Icon } from "./Icon";

const sizes = {
  // 40, the page grey, in every list of trips (H1-2).
  md: "size-icon-circle rounded-pill bg-bg",
  // 36, radius 10, a row of the flag sheet (H1-4, H1-5).
  tile: "size-9 rounded-cell bg-card-raised",
  // 40, brand tint, the trip banner (H3-1, H3-2).
  banner: "size-icon-circle rounded-pill bg-accent-tint",
};

/** A trip's flag (20) in its circle, or the plane in Ink 2 for a trip with no flag (R32). */
export function FlagCircle({ flag, size = "md" }: { flag: string | null; size?: keyof typeof sizes }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center text-title leading-none ${flag ? "" : "text-muted"} ${sizes[size]}`}>
      {flag ?? <Icon name="plane" size="sm" />}
    </span>
  );
}
