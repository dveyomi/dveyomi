/**
 * MX7's light haptic tap on a tab change: a 10 ms buzz where the browser has `navigator.vibrate` (Android
 * Chrome); nothing elsewhere (iPhone Safari and desktop browsers have no vibrate), and nothing with
 * reduced motion, which stills all of MX7.
 */
export function haptic(): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  try {
    navigator.vibrate(10);
  } catch {
    // A browser that refuses (no user gesture, or blocked) just doesn't buzz.
  }
}
