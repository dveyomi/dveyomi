"use client";

import { useRouter } from "next/navigation";
import { slideBetween } from "@/lib/screenSlide";
import { slideBack } from "@/lib/slideBack";
import { jumpBack, pathBefore, stepsBackTo } from "@/lib/trail";

/**
 * What Back and Close do (R151): return to the place you came from, scrolled where you left it, as an iPhone's
 * swipe does. `href` is the screen they lead to, opened afresh only when you didn't come from it. Without one,
 * they go to the page before.
 */
export function useGoBack() {
  const router = useRouter();
  return (href?: string) => {
    if (href === undefined) {
      const before = pathBefore();
      if (before !== undefined && slideBetween(window.location.pathname, before) === "back") slideBack(() => router.back());
      else router.back();
      return;
    }
    const steps = stepsBackTo(href);
    if (steps === 0) router.push(href);
    else slideBack(() => (steps === 1 ? router.back() : jumpBack(steps)));
  };
}
