"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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

/** How long the menu stays on screen while it closes: --motion-fab-out in tokens.css. */
export const FAB_OUT_MS = 160;

type Key = "import" | "manual" | "voice";
const ACTIONS: { href: string; icon: IconName; key: Key }[] = [
  { href: "/settings/import", icon: "upload", key: "import" },
  { href: "/expenses/new", icon: "plus", key: "manual" },
  { href: "/expenses/voice", icon: "mic", key: "voice" },
];

/**
 * The + menu (C1, CT1). A scrim over the whole screen, the nav and its + included; above it only the
 * actions, top to bottom Import from a file, Add manually, Add by voice (C1, R41), and the + turned into ×. The scrim,
 * the × and Escape close it. Renders into document.body. On the rail (`rail`) it is a drop-down under
 * Add expense instead.
 *
 * The actions are ordered by width, widest at the top, so the stack narrows towards the + whatever the
 * language or trip name (R41); equal widths keep C1's order. Motion (R142, X-FAB-A): the × turns in, the
 * actions spring up nearest the + first, and on close everything plays backwards in 0.16 s before the
 * menu goes. With reduced motion none of it runs and it goes at once.
 */
export function AddMenu({ open, onClose, trip = null, rail = false }: Props) {
  const { m } = useI18n();
  const ready = useClientReady();
  const first = useRef<HTMLAnchorElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // Closing: keep it on screen while it animates out (R142). Set during render when `open` flips, as React
  // suggests for state that follows a prop.
  // How it was last opened: the caller drops `rail` as it closes, and the rail's drop-down doesn't animate.
  const [was, setWas] = useState({ open, rail });
  const [leaving, setLeaving] = useState(false);
  if (open !== was.open || (open && rail !== was.rail)) {
    setWas({ open, rail: open ? rail : was.rail });
    setLeaving(!open && !was.rail);
  }
  useEffect(() => {
    if (!leaving) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const t = setTimeout(() => setLeaving(false), reduced ? 0 : FAB_OUT_MS);
    return () => clearTimeout(t);
  }, [leaving]);
  const shown = open || leaving;

  // Widest at the top: measured once the actions are on screen, before the first paint.
  const group = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState<Key[]>(ACTIONS.map((a) => a.key));
  const wordsKey = `${trip ?? ""}|${m.voice.manually}`;
  useLayoutEffect(() => {
    if (!open || !group.current) return;
    const links = [...group.current.querySelectorAll<HTMLAnchorElement>("a[data-key]")];
    const width = new Map(links.map((a) => [a.dataset.key as Key, a.offsetWidth]));
    const next = ACTIONS.map((a) => a.key).sort((x, y) => (width.get(y) ?? 0) - (width.get(x) ?? 0));
    // A measurement after layout, the case layout effects that set state exist for.
    setOrder((prev) => (prev.join() === next.join() ? prev : next));
  }, [open, wordsKey]);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!shown || !ready) return null;
  const words = { import: m.overview.importFromFile, manual: trip ? m.voice.toTrip(trip) : m.voice.manually, voice: m.voice.byVoice };
  const sorted = order.map((k) => ACTIONS.find((a) => a.key === k)!);
  const motion = rail ? "" : `${leaving ? "animate-fab-item-out" : "animate-fab-item-in"} origin-right motion-reduce:animate-none`;
  const actions = (place: string) => (
    <div ref={group} role="group" aria-label={m.voice.menu} className={`${place} flex flex-col gap-2.5 ${leaving ? "pointer-events-none" : ""}`}>
      {sorted.map((a, i) => (
        <Link
          key={a.key}
          data-key={a.key}
          ref={i === 0 ? first : undefined}
          href={a.href}
          onClick={onClose}
          style={rail ? undefined : { animationDelay: leaving ? undefined : `calc(var(--stagger-fab-item) * ${sorted.length - 1 - i})` }}
          className={`flex h-picker items-center gap-2.5 rounded-pill bg-card pr-4.5 pl-3.5 text-row font-semibold whitespace-nowrap text-text shadow-float ${motion} ${focusRing}`}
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
      <div
        data-scrim
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-scrim ${leaving ? "pointer-events-none animate-fab-scrim-out" : "animate-fab-scrim-in"} motion-reduce:animate-none`}
      />
      <div className="fixed inset-x-4 bottom-safe z-50 mx-auto flex max-w-phone justify-end">
        {actions("absolute right-0 bottom-full mb-4 items-end")}
        <Fab label={m.common.close} icon="close" expanded onClick={onClose} turn={leaving ? "out" : "in"} />
      </div>
    </>,
    document.body,
  );
}
