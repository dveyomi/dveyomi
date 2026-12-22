"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";
import { useI18n } from "@/i18n/client";
import { focusRing } from "./focus";
import { haptic } from "./haptic";
import { Icon } from "./Icon";
import { leaveToastTurn, retakeToastTurn, setScreenReader, takeToastTurn, toastTurns, useScreenReader } from "./toastTurn";

/** R131 rule 5: 4 s without an action, 8 s with Undo (the time-left line runs over --motion-toast-undo). */
export const TOAST_MS = 4_000;
export const TOAST_UNDO_MS = 8_000;
/** The way out (--motion-toast-out); the reduced-motion fade is shorter and ends inside it. */
const OUT_MS = 180;
/** Dragged further down than this, it closes; less, it springs back (TS3). */
const DRAG_CLOSE = 40;

const positions = {
  // 100 from the bottom, above the nav and the + (16 above them). From 768 the nav is a rail: 24.
  "above-nav": "fixed inset-x-4 bottom-toast-nav z-40 mx-auto max-w-phone md:bottom-toast",
  // 24 from the bottom on a screen without the nav (D9c).
  bottom: "fixed inset-x-4 bottom-toast z-40 mx-auto max-w-phone",
  // In the flow: just above the form's buttons, so above the keypad (C9), and in the gallery.
  inline: "relative",
};

type Props = {
  /** What happened, with the number: "Moved £12.40 to Eating out" (TS2). */
  message: string;
  /** An optional second line, 13 in the soft inverse ink: "£10.99 a month · next on 20 Dec" (E6y). */
  subline?: string;
  /** The one action. The toast closes when it is tapped. */
  onUndo?: () => void;
  /** Called once it has gone: timed out, dragged down, Undo, Escape, or replaced by a newer toast. */
  onClose?: () => void;
  position?: keyof typeof positions;
  /**
   * An error you can act on (a failed Undo): no check, no timer, it stays until you act. R131 keeps errors
   * out of toasts; this one is the voice Undo's retry (decisions-for-david.md, Task 5b).
   */
  error?: boolean;
};

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * The one toast (R131, TS2, TS3): Ink, radius 16, a brand circle whose check draws in, the title 15/500
 * and an optional second line 13, Undo in accent-inverse with a 44 target, and a thin line showing the time left.
 * It springs in and sinks out (reduced motion: a fade), is read out politely (role="status"), and goes
 * after 4 s, or 8 s with Undo. Pressing it pauses the time; dragging it down closes it. With a screen
 * reader on, a toast with Undo stays until closed. One at a time: a new one replaces it.
 * Give it a new `key` to show a new toast with the same words.
 */
export function Toast({ message, subline, onUndo, onClose, position = "above-nav", error = false }: Props) {
  const { m } = useI18n();
  const screenReader = useScreenReader();
  const [token] = useState(() => ({}));
  const [phase, setPhase] = useState<"shown" | "leaving" | "gone">("shown");
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [drag, setDrag] = useState<{ dy: number; still: boolean } | null>(null);
  const start = useRef<{ y: number; still: boolean } | null>(null);
  const byPointer = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  /** Where focus was before it came into the toast, to give it back when the toast closes under it. */
  const cameFrom = useRef<HTMLElement | null>(null);
  const remaining = useRef(onUndo ? TOAST_UNDO_MS : TOAST_MS);
  const closed = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const stays = error || (screenReader && onUndo !== undefined);
  const paused = pressed || focused;
  const close = useCallback(() => setPhase((p) => (p === "shown" ? "leaving" : p)), []);

  // Take the turn (the toast before goes) and tap once as it appears (TS3; none with reduced motion).
  // A screen kept by Activity runs this again when shown again: that is the same show, so no second tap,
  // and if a newer toast came meanwhile this one has gone. (React's Strict Mode rerun takes it straight back.)
  const shownAt = useRef<number | null>(null);
  useEffect(() => {
    const drop = () => setPhase("gone");
    if (shownAt.current === null) {
      takeToastTurn(token, drop);
      shownAt.current = toastTurns();
      haptic();
    } else if (toastTurns() !== shownAt.current || !retakeToastTurn(token, drop)) {
      drop();
    }
    return () => leaveToastTurn(token);
  }, [token]);

  // The time left: runs only while shown, not held or focused, and not staying.
  useEffect(() => {
    if (phase !== "shown" || paused || stays) return;
    const began = Date.now();
    const timer = setTimeout(close, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - began));
    };
  }, [phase, paused, stays, close]);

  useEffect(() => {
    if (phase === "leaving") {
      const timer = setTimeout(() => setPhase("gone"), OUT_MS);
      return () => clearTimeout(timer);
    }
    if (phase === "gone" && !closed.current) {
      closed.current = true;
      leaveToastTurn(token);
      onCloseRef.current?.();
    }
  }, [phase, token]);

  if (phase === "gone") return null;
  const leaving = phase === "leaving";

  function down(e: PointerEvent<HTMLDivElement>) {
    byPointer.current = true;
    if ((e.target as Element).closest("button")) return;
    setPressed(true);
    start.current = { y: e.clientY, still: reducedMotion() };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!start.current) return;
    setDrag({ dy: Math.max(0, e.clientY - start.current.y), still: start.current.still });
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const from = start.current;
    start.current = null;
    setPressed(false);
    setDrag(null);
    if (from && e.clientY - from.y > DRAG_CLOSE) close();
  }
  function cancel() {
    start.current = null;
    setPressed(false);
    setDrag(null);
  }
  function focus(e: FocusEvent<HTMLDivElement>) {
    setFocused(true);
    const from = e.relatedTarget as HTMLElement | null;
    if (from && !e.currentTarget.contains(from)) cameFrom.current = from;
    // Reached without a pointer: keyboard or a screen reader, which needs time to find and use Undo.
    if (!byPointer.current && onUndo) setScreenReader(true);
    byPointer.current = false;
  }
  function blur(e: FocusEvent<HTMLDivElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  }
  // Closing under focus (keyboard or screen reader) would drop it on the page itself: give it back to
  // where it came from, or to the screen's main content. A caller's onUndo may then move it on (C9).
  function giveBackFocus() {
    const el = root.current;
    if (!el || !el.contains(document.activeElement)) return;
    const back = cameFrom.current;
    if (back?.isConnected) return back.focus({ preventScroll: true });
    const main = document.querySelector("main");
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: true });
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Escape") return;
    giveBackFocus();
    close();
  }

  const dragging = drag !== null && drag.dy > 0;
  const style = dragging
    ? ({ ...(drag.still ? {} : { "--toast-dy": `${drag.dy}px` }), opacity: 1 - Math.min(drag.dy / 120, 0.8) } as CSSProperties)
    : undefined;
  const motion = leaving
    ? "pointer-events-none motion-safe:animate-toast-out motion-reduce:animate-toast-fade-out"
    : "motion-safe:animate-toast-in motion-reduce:animate-toast-fade-in";
  const showLine = onUndo !== undefined && !stays;

  return (
    <div
      ref={root}
      role="status"
      aria-hidden={leaving || undefined}
      data-paused={paused || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onFocus={focus}
      onBlur={blur}
      onKeyDown={key}
      style={style}
      className={`flex min-h-14 touch-none items-center gap-2.5 rounded-md bg-inverse py-2.5 pr-2.5 pl-3.5 text-accent-ink shadow-toast select-none ${positions[position]} ${motion} ${dragging && !drag.still ? "translate-y-(--toast-dy)" : pressed ? "" : "motion-safe:transition-transform"}`}
    >
      {error ? null : (
        <span data-check aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-pill bg-accent text-accent-ink">
          <Icon name="check-drawn" size="xs" />
        </span>
      )}
      <p className="min-w-0 flex-1">
        {/* Two lines at most (R131): the title wraps to two on its own, one with a second line (TS2, C9). */}
        <span className={`block text-row font-medium ${subline ? "truncate" : "line-clamp-2"}`}>{message}</span>
        {subline ? <span className="mt-0.5 block truncate text-caption text-inverse-soft">{subline}</span> : null}
      </p>
      {onUndo ? (
        <button
          type="button"
          onClick={() => {
            giveBackFocus();
            onUndo();
            close();
          }}
          className={`min-h-icon-button min-w-icon-button shrink-0 rounded-sm px-1 text-row font-semibold text-accent-inverse ${focusRing}`}
        >
          {m.ds.undo}
        </button>
      ) : null}
      {showLine ? (
        <span data-time-left aria-hidden="true" className="absolute inset-x-3.5 bottom-1.5 h-0.5 overflow-hidden rounded-pill bg-toast-track">
          <span className="toast-line absolute inset-0 rounded-pill bg-toast-line" />
        </span>
      ) : null}
    </div>
  );
}
