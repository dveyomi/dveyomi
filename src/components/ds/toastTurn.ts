import { useSyncExternalStore } from "react";

/**
 * One toast at a time (R131 rule 4): the toast on screen holds the turn, and a new one takes it, so the
 * old one goes at once, wherever on the page each was rendered.
 */
type Holder = { token: object; drop: () => void };
let holder: Holder | null = null;

export function takeToastTurn(token: object, drop: () => void): void {
  if (holder && holder.token !== token) holder.drop();
  holder = { token, drop };
  turns += 1;
}

/**
 * A toast whose screen is shown again (Activity) takes its turn back only if no newer toast has taken it
 * meanwhile. Returns false when one has: that toast's moment is over.
 */
export function retakeToastTurn(token: object, drop: () => void): boolean {
  if (holder && holder.token !== token) return false;
  holder = { token, drop };
  return true;
}

/** Bumped on each turn taken, so a returning toast can tell whether a newer one came while it was hidden. */
let turns = 0;
export function toastTurns(): number {
  return turns;
}

export function leaveToastTurn(token: object): void {
  if (holder?.token === token) holder = null;
}

/**
 * Whether a screen reader (or another way of moving without a pointer) is in use. A web page can't ask
 * the phone whether VoiceOver or TalkBack is on, so the toast turns this on when its Undo is reached
 * without a pointer, and it stays on for the visit: from then on a toast with Undo stays until closed
 * (R131 rule 5).
 */
let screenReader = false;
const listeners = new Set<() => void>();

export function setScreenReader(on: boolean): void {
  if (screenReader === on) return;
  screenReader = on;
  for (const l of listeners) l();
}

export function useScreenReader(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => screenReader,
    () => false,
  );
}
