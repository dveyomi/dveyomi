import type { ReactNode } from "react";
import { Button } from "./Button";
import type { IconName } from "./Icon";
import { IconCircle } from "./IconCircle";

type Props = {
  icon: IconName;
  title: string;
  /** One friendly line (14, Ink 2). */
  body: string;
  /** One action, a 48 primary button (a full-width 52 on its own screen). */
  action?: { label: string; href: string };
  /**
   * "card" (the default) sits inside the card that would hold the list (D11, E3). "screen" is the whole
   * screen's content (E5): its own card, a 20 title, and a full-width 52 action.
   */
  size?: "card" | "screen";
  /** Shown between the line and the action: E5's suggestion pills. */
  children?: ReactNode;
};

/**
 * DS3 Empty state: the same frame as the full screen, with a 56 brand icon circle (a 26 icon), a title (17/600),
 * one line and one action (D11, D12). It sits inside the card that would hold the list.
 */
export function EmptyState({ icon, title, body, action, size = "card", children }: Props) {
  if (size === "screen") {
    return (
      <section className="flex flex-col items-center gap-2.5 rounded-lg bg-card px-5 py-6 text-center shadow-card">
        <IconCircle icon={icon} tone="brand" size="xl" />
        <h2 className="text-title font-semibold">{title}</h2>
        <p className="text-label text-muted">{body}</p>
        {children ? <div className="my-2">{children}</div> : null}
        {action ? (
          <Button size="bottom" variant="primary" href={action.href}>
            {action.label}
          </Button>
        ) : null}
      </section>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2 px-2 pt-3 pb-5 text-center">
      <IconCircle icon={icon} tone="brand" size="xl" />
      <h3 className="mt-1 text-heading font-semibold">{title}</h3>
      <p className="max-w-70 text-label text-muted">{body}</p>
      {children}
      {action ? (
        <Button size="card" variant="primary" href={action.href} className="mt-2">
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
