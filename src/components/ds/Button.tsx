import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { focusRing } from "./focus";

export type ButtonSize = "bottom" | "card";
export type ButtonVariant = "primary" | "tonal" | "tint" | "text" | "danger" | "dangerText" | "dangerTint" | "outline" | "outlineInk";

const sizes: Record<ButtonVariant, Record<ButtonSize, string>> = {
  // 52 when it is the screen's main action at the bottom, 48 inside a card or an empty state (R68).
  primary: { bottom: "h-button w-full px-6 text-body", card: "h-button-card px-5.5 text-row" },
  tonal: { bottom: "h-button w-full px-6 text-body", card: "h-button-card px-5.5 text-row" },
  // A text link is 44 tall, for "Decide later".
  // A tinted action beside a balance, 44 tall (X-CashC's Take out cash).
  tint: { bottom: "h-button w-full px-6 text-body", card: "h-icon-button px-4 text-row" },
  text: { bottom: "min-h-icon-button px-4 text-row", card: "min-h-icon-button px-4 text-row" },
  // Delete beside Save (E7): the grey fill, hugging its label.
  danger: { bottom: "h-button px-5.5 text-body", card: "h-button-card px-5.5 text-row" },
  // A red text link, 44 tall: I1's Sign out.
  dangerText: { bottom: "min-h-icon-button px-4 text-row", card: "min-h-icon-button px-4 text-row" },
  // I3's Delete account: the red tint, full width.
  dangerTint: { bottom: "h-button w-full px-6 text-body", card: "h-button-card px-5.5 text-row" },
  // An empty state's invitation inside a card, full width and 44 tall (D8e "Add a category").
  outline: { bottom: "h-icon-button w-full px-5 text-row", card: "h-icon-button w-full px-5 text-row" },
  // A1's Continue with Google: 52, full width, with its mark.
  outlineInk: { bottom: "h-button w-full gap-2.5 px-6 text-body", card: "h-button-card gap-2.5 px-5.5 text-row" },
};

const looks: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-ink font-semibold",
  tonal: "bg-card-raised text-text font-medium",
  tint: "bg-accent-tint text-accent-tint-ink font-semibold",
  text: "text-accent-fg font-semibold",
  danger: "bg-card-raised text-danger-fg font-semibold",
  dangerText: "text-danger-fg font-semibold",
  dangerTint: "bg-danger-tint text-danger-fg font-semibold disabled:opacity-55 aria-disabled:opacity-55",
  outline: "border border-border-control text-accent-fg font-semibold",
  outlineInk: "bg-card border border-border-control text-text font-semibold disabled:opacity-55 aria-disabled:opacity-55",
};

/** Classes for a ds button; exported for the rare control that must look like one (a file input's label). */
export function buttonClasses(size: ButtonSize, variant: ButtonVariant, hug = false): string {
  return [
    "press inline-flex shrink-0 items-center justify-center rounded-pill whitespace-nowrap",
    // The red tint fades instead (I3): grey would read as a different button.
    variant === "dangerTint" || variant === "outlineInk" ? "" : "disabled:bg-card-raised disabled:text-muted-2 aria-disabled:bg-card-raised aria-disabled:text-muted-2",
    variant === "text" || variant === "dangerText" ? "disabled:bg-transparent" : "",
    hug && size === "bottom" ? "h-button px-4 text-body" : sizes[variant][size],
    looks[variant],
    focusRing,
  ].join(" ");
}

type Common = {
  size: ButtonSize;
  variant: ButtonVariant;
  children: ReactNode;
  className?: string;
  /** A bottom button that hugs its label beside the main action (C2 Add another), not the full row. */
  hug?: boolean;
};
type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type AsLink = Common & Omit<ComponentProps<typeof Link>, "className" | "children">;

/**
 * DS2 Buttons. Primary: brand fill, one per screen, says the action and amount. Tonal: grey fill for the
 * second choice. Text: brand link, 44 tall. The label stays on one line. `className` is for layout only
 * (flex-1, a grid cell), never for colour or size.
 */
export function Button({ size, variant, children, className = "", hug = false, ...rest }: AsButton | AsLink) {
  const classes = `${buttonClasses(size, variant, hug)} ${className}`.trim();
  if (rest.href !== undefined) {
    return (
      <Link {...(rest as Omit<AsLink, keyof Common>)} className={classes}>
        {children}
      </Link>
    );
  }
  const { type = "button", ...button } = rest as Omit<AsButton, keyof Common>;
  return (
    <button {...button} type={type} className={classes}>
      {children}
    </button>
  );
}
