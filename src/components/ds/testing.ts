import { vi } from "vitest";
/** A 44px tap target: the control is 44 tall itself, or carries the invisible `after:` hit area. */
export function has44Target(el: Element): boolean {
  const c = el.getAttribute("class") ?? "";
  return /(?:^|\s)(?:min-h-icon-button|size-icon-button|h-button|h-button-card|size-fab|h-segment)(?:\s|$)/.test(c) || /(?:^|\s)after:min-h-icon-button(?:\s|$)/.test(c);
}

/**
 * jsdom runs no CSS animations, so a closing sheet or menu leaves no copy there. This gives every element one
 * running animation; call what it returns to end them.
 */
export function stubLeaving(): () => Promise<void> {
  let done = () => {};
  const finished = new Promise<void>((resolve) => (done = resolve));
  Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, writable: true, value: () => [] });
  vi.spyOn(Element.prototype, "getAnimations").mockReturnValue([{ finished } as unknown as Animation]);
  return async () => {
    done();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
}
