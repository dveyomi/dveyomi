import { Button } from "./Button";
import type { IconName } from "./Icon";
import { IconCircle } from "./IconCircle";

type Props = {
  icon: IconName;
  title: string;
  /** One friendly line (14, Ink 2). */
  body: string;
  /** One action, a 48 primary button. */
  action?: { label: string; href: string };
};

/**
 * DS3 Empty state: the same frame as the full screen, with a 56 brand icon circle (a 26 icon), a title (17/600),
 * one line and one action (D11, D12). It sits inside the card that would hold the list.
 */
export function EmptyState({ icon, title, body, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-2 px-2 pt-3 pb-5 text-center">
      <IconCircle icon={icon} tone="brand" size="xl" />
      <h3 className="mt-1 text-heading font-semibold">{title}</h3>
      <p className="max-w-70 text-label text-muted">{body}</p>
      {action ? (
        <Button size="card" variant="primary" href={action.href} className="mt-2">
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
