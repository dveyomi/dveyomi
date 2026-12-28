"use client";

import { useLayoutEffect, useRef } from "react";
import { afterSlide, changedFrom, playOnce } from "./lastSeen";
import { leaveBehind } from "./leaveBehind";

type Props = {
  /** The amount as shown: "£312.40". */
  text: string;
  /** Names this amount, so it can tell a new value from the one you last saw ("left:2026-12-01"). */
  remember: string;
  className?: string;
};

/**
 * A big amount. When it isn't what you last saw, the old one fades out in its place as the new one fades in
 * (R149). The first time, and with reduced motion, it is simply there.
 */
export function FadingAmount({ text, remember, className = "" }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const was = changedFrom(`amount:${remember}`, text);
    if (!el?.parentElement || was === undefined) return;
    const old = el.cloneNode() as HTMLElement;
    old.textContent = was;
    old.style.animationDelay = afterSlide();
    old.classList.add("absolute", "top-0", "animate-amount-in");
    // Centred amounts stay centred, whatever their length.
    if (getComputedStyle(el).textAlign === "center") old.classList.add("left-1/2", "-translate-x-1/2");
    else old.classList.add("left-0");
    leaveBehind(old, el.parentElement, { "animate-amount-in": "animate-amount-out" });
    playOnce(el, "animate-amount-in");
  }, [remember, text]);
  return (
    <span className="relative inline-block">
      <span ref={ref} className={`inline-block whitespace-nowrap tabular-nums motion-reduce:animate-none ${className}`}>
        {text}
      </span>
    </span>
  );
}
