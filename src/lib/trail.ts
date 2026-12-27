import { slideBetween } from "./screenSlide";

/** The paths behind this one in the browser's history, as far as we saw them. In memory: a reload starts again. */
let paths: string[] = [];
/** How far down each was scrolled. */
let tops: number[] = [];
let at = 0;
/** Steps a jump of ours is about to take. */
let jumping = 0;
let watching = false;
/** Stops a return to your place that is still waiting; null when none is. */
let stopReturning: (() => void) | null = null;

/** How long a screen may take to load before we give up on its place. */
const GIVE_UP_MS = 5000;

const here = () => window.location.pathname;

function forget() {
  [paths, tops, at] = [[here()], [window.scrollY], 0];
}

/**
 * Scrolls back to where this screen was left. The browser does that itself when the screen is ready; one that
 * loads again (after saving something) is too short at first, so wait until it is long enough. Any touch,
 * wheel or key means you have moved on.
 */
function returnToPlace(top: number) {
  stopReturning?.();
  const started = Date.now();
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const type of ["touchstart", "wheel", "keydown"]) window.removeEventListener(type, stop);
    stopReturning = null;
  };
  const look = () => {
    if (document.documentElement.scrollHeight - window.innerHeight >= top) {
      if (Math.abs(window.scrollY - top) > 1) window.scrollTo(0, top);
      return stop();
    }
    if (Date.now() - started > GIVE_UP_MS) return stop();
    frame = requestAnimationFrame(look);
  };
  stopReturning = stop;
  for (const type of ["touchstart", "wheel", "keydown"]) window.addEventListener(type, stop, { passive: true });
  frame = requestAnimationFrame(look);
}

function onPop() {
  const path = here();
  const [before, after] = [paths[at - 1], paths[at + 1]];
  const jumped = jumping;
  jumping = 0;
  if (jumped && paths[at - jumped] === path) at -= jumped;
  else if (before === path && after !== path) at -= 1;
  else if (after === path && before !== path) at += 1;
  else return forget(); // No telling where we are, so Back opens its screen afresh.
  returnToPlace(tops[at] ?? 0);
}

/** Starts following the browser's history, which doesn't say what is in it. Once: the app keeps one trail. */
export function watchTrail() {
  if (watching) return;
  watching = true;
  forget();
  const { history } = window;
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  history.pushState = (...args) => {
    push(...args);
    stopReturning?.();
    at += 1;
    paths = [...paths.slice(0, at), here()];
    tops = [...tops.slice(0, at), 0];
  };
  history.replaceState = (...args) => {
    replace(...args);
    paths[at] = here();
  };
  window.addEventListener("popstate", onPop);
  window.addEventListener(
    "scroll",
    () => {
      // Not while a short, loading screen is on its way back to its place.
      if (!stopReturning) tops[at] = window.scrollY;
    },
    { passive: true },
  );
}

/** The path one step back, if we saw it. */
export const pathBefore = (): string | undefined => paths[at - 1];

/**
 * How many steps back the screen `href` names is: past the screens opened from it, and no further. 0 when you
 * didn't come from there.
 */
export function stepsBackTo(href: string): number {
  const target = href.split(/[?#]/)[0];
  for (let i = at - 1; i >= 0; i -= 1) {
    if (paths[i] === target) return at - i;
    if (slideBetween(paths[i], target) !== "back") return 0;
  }
  return 0;
}

/** Goes back several steps at once. */
export function jumpBack(steps: number) {
  jumping = steps;
  window.history.go(-steps);
}
