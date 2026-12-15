import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** DS3 Leftover, right after you choose: a green 14/600 line with a tick, a divider above, in the summary card (R19). */
export function LeftoverLine({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 border-t border-border pt-2.5 text-label font-semibold text-positive-fg">
      <span className="mt-px">
        <Icon name="check" size="sm" />
      </span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}
