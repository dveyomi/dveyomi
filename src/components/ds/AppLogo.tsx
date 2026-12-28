import { Icon } from "./Icon";

/** A1's mark: a 64 tile, radius 20, in the accent gradient, with the pound sign in white (32, stroke 2 as drawn). */
export function AppLogo() {
  return (
    <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-lg bg-linear-135 from-accent to-accent-2 text-accent-ink">
      <Icon name="pound" size="logo" />
    </span>
  );
}
