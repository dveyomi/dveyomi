import { isFocusedRoute } from "@/components/ds/focusedRoutes";

/** How deep a screen is: a tab is 1, what it opens 2 or 3, and a form or other focused screen deeper than any of them. */
const depth = (path: string) => path.split("/").filter(Boolean).length + (isFocusedRoute(path) ? 10 : 0);
const section = (path: string) => path.split("/")[1];

/** "in" when `to` is deeper than `from`, "back" when it is less deep, null for a change of tab (R150). */
export function slideBetween(from: string, to: string): "in" | "back" | null {
  const deeper = depth(to) - depth(from);
  if (deeper === 0) return null;
  // Another tab, from a screen that shows the nav: that is the nav, not Back.
  if (depth(to) === 1 && section(to) !== section(from) && !isFocusedRoute(from)) return null;
  return deeper > 0 ? "in" : "back";
}
