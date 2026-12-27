"use client";

import { useSyncExternalStore } from "react";

/** How long an expense counts as new: long enough to get back to its list, too short to surprise you later. */
const NEW_MS = 30_000;

let added: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

function set(next: ReadonlySet<string>) {
  added = next;
  listeners.forEach((l) => l());
}

/** Expenses just added or put back: their rows are tinted once (R148). */
export function markAdded(ids: string[]): void {
  if (ids.length === 0) return;
  set(new Set([...added, ...ids]));
  setTimeout(() => unmarkAdded(ids), NEW_MS);
}

/** Their tint has played, or its time is up. */
export function unmarkAdded(ids: string[]): void {
  if (ids.some((id) => added.has(id))) set(new Set([...added].filter((id) => !ids.includes(id))));
}

export function forgetAdded(): void {
  set(new Set());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Whether this expense was just added. */
export function useJustAdded(id: string | undefined): boolean {
  return useSyncExternalStore(
    subscribe,
    () => id !== undefined && added.has(id),
    () => false,
  );
}
