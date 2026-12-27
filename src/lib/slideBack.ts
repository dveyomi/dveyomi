/** Phones only: across a wide screen it would be a lot of movement. None with reduced motion (R150). */
export const slides = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !window.matchMedia("(min-width: 768px)").matches;

/** The longest the old picture may hold the screen. The screen behind is kept ready, so it is nearly always there at once. */
const HOLD_MS = 300;

let landed: (() => void) | null = null;

/**
 * Runs `go`, which goes back in the browser's history, inside a slide. React never animates the browser's back
 * (an iPhone's swipe has its own slide), so our own Back and Close start theirs here; ScreenSlide says when the
 * old screen is back, and which way it moves.
 */
export function slideBack(go: () => void) {
  if (landed) return;
  if (typeof document.startViewTransition !== "function" || !slides()) return go();
  document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          landed = null;
          resolve();
        };
        const timer = setTimeout(done, HOLD_MS);
        landed = done;
        go();
      }),
  );
}

/** The screen we went back to is on the page. The browser puts its scroll back just after, so wait one turn. */
export function arrived() {
  const done = landed;
  if (done) setTimeout(done, 0);
}
