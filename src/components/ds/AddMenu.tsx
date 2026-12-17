"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/client";
import { Fab } from "./Fab";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";
import { useClientReady } from "./usePortal";

type Props = {
  open: boolean;
  onClose: () => void;
  /**
   * The trip running today (CT1, H3-3): Add manually reads "Add to Taiwan trip" (R31). The add form and
   * voice pick the running trip from the date themselves (CT2, CT11).
   */
  trip?: string | null;
  /**
   * On the desktop rail: the actions drop down under Add expense, in place (the caller's box is the
   * anchor), with no scrim and no × (Add expense itself closes it).
   */
  rail?: boolean;
};

const ACTIONS: { href: string; icon: IconName; key: "import" | "manual" | "voice" }[] = [
  { href: "/settings/import", icon: "upload", key: "import" },
  { href: "/expenses/new", icon: "plus", key: "manual" },
  { href: "/expenses/voice", icon: "mic", key: "voice" },
];

/**
 * The + menu (C1, CT1). A scrim over the whole screen, the nav and its + included; above it only the
 * actions, top to bottom Import from a file, Add manually, Add by voice (C1, R41), and the + turned into ×. The scrim,
 * the × and Escape close it. Renders into document.body. On the rail (`rail`) it is a drop-down under
 * Add expense instead.
 */
export function AddMenu({ open, onClose, trip = null, rail = false }: Props) {
  const { m } = useI18n();
  const ready = useClientReady();
  const first = useRef<HTMLAnchorElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || !ready) return null;
  const words = { import: m.overview.importFromFile, manual: trip ? m.voice.toTrip(trip) : m.voice.manually, voice: m.voice.byVoice };
  const actions = (place: string) => (
    <div role="group" aria-label={m.voice.menu} className={`${place} flex flex-col gap-2.5`}>
      {ACTIONS.map((a, i) => (
        <Link
          key={a.key}
          ref={i === 0 ? first : undefined}
          href={a.href}
          onClick={onClose}
          className={`flex h-picker items-center gap-2.5 rounded-pill bg-card pr-4.5 pl-3.5 text-row font-semibold whitespace-nowrap text-text shadow-float ${focusRing}`}
        >
          <span className="text-accent-fg">
            <Icon name={a.icon} />
          </span>
          {words[a.key]}
        </Link>
      ))}
    </div>
  );
  if (rail) return actions("absolute top-full left-0 z-50 mt-2 items-start");
  return createPortal(
    <>
      <div data-scrim aria-hidden="true" onClick={onClose} className="fixed inset-0 z-40 bg-scrim" />
      <div className="fixed inset-x-4 bottom-safe z-50 mx-auto flex max-w-phone justify-end">
        {actions("absolute right-0 bottom-full mb-4 items-end")}
        <Fab label={m.common.close} icon="close" expanded onClick={onClose} />
      </div>
    </>,
    document.body,
  );
}
