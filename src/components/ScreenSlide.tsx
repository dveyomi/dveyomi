"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useState, ViewTransition } from "react";
import { slideBetween } from "@/lib/screenSlide";

type Shown = { path: string; way: "in" | "back" | null; count: number };

/** Well past --motion-screen: a slow phone may take a moment to start, and must not lose the way halfway. */
const SLIDE_MS = 900;

/** Phones only: across a wide screen it would be a lot of movement. None with reduced motion. */
const slides = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !window.matchMedia("(min-width: 768px)").matches;

/**
 * Slides the whole screen across as you open one and go back (R150; the movement is in globals.css). It watches
 * the path, so no link has to say which way it goes. The browser only takes its before-and-after pictures when a
 * ViewTransition enters, so this one renews itself for each slide and at no other time. An iPhone's swipe back
 * plays its own slide: React never animates the browser's back, so ours doesn't play after it.
 *
 * In the layout before the screen, so the screen's own bars and amounts know a slide has begun.
 */
export function ScreenSlide() {
  const path = usePathname();
  const [shown, setShown] = useState<Shown>({ path, way: null, count: 0 });
  if (path !== shown.path) {
    const way = slides() ? slideBetween(shown.path, path) : null;
    setShown({ path, way, count: way ? shown.count + 1 : shown.count });
  }
  const { way, count } = shown;
  useLayoutEffect(() => {
    const html = document.documentElement;
    if (!way) return;
    html.dataset.slide = way;
    const timer = setTimeout(() => delete html.dataset.slide, SLIDE_MS);
    return () => {
      clearTimeout(timer);
      delete html.dataset.slide;
    };
  }, [way, count]);
  // Nothing until the first slide: a ViewTransition in the first page would hold up how it loads.
  if (count === 0) return null;
  return (
    <ViewTransition key={count} default="none" enter="auto">
      <span aria-hidden="true" className="pointer-events-none fixed top-0 left-0 size-px" />
    </ViewTransition>
  );
}
