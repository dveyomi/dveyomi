"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { IconButton } from "./IconButton";
import { useInSkeletonForm } from "./Skeleton";
import { useGoBack } from "./useGoBack";

type Props = {
  /** tab: the page title on the left. back / close / trip: a round button on the left, the title centred. */
  kind: "tab" | "back" | "close" | "trip";
  title: ReactNode;
  /** A date line under a centred title (13, Ink 2). */
  subtitle?: string;
  /** On the right: a status chip or Trips on a tab, the ⋯ on a pushed or trip screen. */
  action?: ReactNode;
  /** The screen Back or Close leads to, where you left it if you came from it (R151); without it, the previous page. */
  backHref?: string;
  /** What Close does instead, when it stays on the page. */
  onClose?: () => void;
  /** What Back does when it stays on the page (setup's steps). */
  onBack?: () => void;
  /** Turns the button on the left (Back or Close) off, while a save runs (setup). */
  leftDisabled?: boolean;
};

/**
 * DS4 Screen header (R79). A tab screen: page title (22) and an optional action. A pushed screen: a round
 * Back, the title centred (17/600) with an optional date line, and an empty 44 on the right to keep it
 * centred unless there is a ⋯. Forms use Close on the left. Trip screens: flag + name and the ⋯.
 * Inside a SkeletonForm it draws nothing: a loading form's header sits above it, where Back and Close work (R111).
 */
export function ScreenHeader(props: Props) {
  return useInSkeletonForm() ? null : <Header {...props} />;
}

function Header({ kind, title, subtitle, action, backHref, onClose, onBack, leftDisabled }: Props) {
  const { m } = useI18n();
  const goBack = useGoBack();

  if (kind === "tab") {
    return (
      <header className="flex min-h-icon-button items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-page font-semibold">{title}</h1>
        {action}
      </header>
    );
  }

  const left =
    kind === "close" ? (
      <IconButton icon="close" label={m.common.close} onClick={onClose ?? (() => goBack(backHref))} disabled={leftDisabled} />
    ) : onBack ? (
      <IconButton icon="back" label={m.common.back} onClick={onBack} disabled={leftDisabled} />
    ) : backHref !== undefined ? (
      <IconButton icon="back" label={m.common.back} href={backHref} onNavigate={(event) => {
        event.preventDefault();
        goBack(backHref);
      }} />
    ) : (
      <IconButton icon="back" label={m.common.back} onClick={() => goBack()} disabled={leftDisabled} />
    );

  return (
    <header className="flex min-h-icon-button items-center gap-2">
      {left}
      <div className="min-w-0 flex-1 text-center">
        <h1 className="truncate text-heading font-semibold">{title}</h1>
        {subtitle ? <p className="truncate text-caption text-muted">{subtitle}</p> : null}
      </div>
      {action ?? <span data-header-spacer aria-hidden="true" className="size-icon-button shrink-0" />}
    </header>
  );
}
