/** A 44px tap target: the control is 44 tall itself, or carries the invisible `after:` hit area. */
export function has44Target(el: Element): boolean {
  const c = el.getAttribute("class") ?? "";
  return /(?:^|\s)(?:min-h-icon-button|size-icon-button|h-button|h-button-card|size-fab|h-segment)(?:\s|$)/.test(c) || /(?:^|\s)after:min-h-icon-button(?:\s|$)/.test(c);
}
