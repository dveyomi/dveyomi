/**
 * What each bar and big amount showed last time you saw it, so only one that changed moves (R147, R149). Kept in
 * memory: it lasts across screens, and is empty again after a reload.
 */
const seen = new Map<string, string | number>();

/** Remembers `value` for `key`, and returns what it was if you last saw something else. */
export function changedFrom<T extends string | number>(key: string, value: T): T | undefined {
  const was = seen.get(key) as T | undefined;
  seen.set(key, value);
  return was === value ? undefined : was;
}

/** Signing out: the next person on this browser must not see the last one's amounts. */
export function forgetSeen(): void {
  seen.clear();
}

/** Plays a CSS animation class from its start, once: a kept screen shown again must not repeat it. */
export function playOnce(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
  el.addEventListener("animationend", () => el.classList.remove(name), { once: true });
}
