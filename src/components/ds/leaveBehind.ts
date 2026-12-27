/**
 * Lets a sheet or menu animate out although React has already removed it. Most screens stop rendering a sheet
 * to close it, so the real one can't stay to animate: this puts a copy in `parent`, swaps the classes in
 * `swaps` (in → out), and removes it once its animation ends. Call it from a layout effect's clean-up.
 *
 * The copy is only a picture: it can't be tapped, focused or read out, and carries no ids, names or roles.
 * With nothing to animate (reduced motion, or a browser without animations) no copy is left.
 */
export function leaveBehind(node: HTMLElement, parent: HTMLElement, swaps: Record<string, string>): HTMLElement | null {
  const copy = node.cloneNode(true) as HTMLElement;
  for (const el of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) {
    for (const name of ["id", "name", "for", "role", "data-scrim"]) el.removeAttribute(name);
    const swap = Object.keys(swaps).find((from) => el.classList.contains(from));
    if (swap) el.classList.replace(swap, swaps[swap]);
    // Anything else inside has already played, or would never end.
    else if (el.style) el.style.animationName = "none";
  }
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  copy.setAttribute("data-leaving", "");
  copy.classList.add("pointer-events-none");
  parent.append(copy);
  const running = copy.getAnimations?.({ subtree: true }) ?? [];
  if (running.length === 0) {
    copy.remove();
    return null;
  }
  void Promise.allSettled(running.map((a) => a.finished)).then(() => copy.remove());
  return copy;
}
