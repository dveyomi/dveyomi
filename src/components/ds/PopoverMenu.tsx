"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";
import { leaveBehind } from "./leaveBehind";

export type PopoverMenuItem =
  | { label: string; icon: IconName; href: string; tone?: "danger" }
  | { label: string; icon: IconName; onSelect: () => void; tone?: "danger" };

type Props = {
  /** The ⋯ button's accessible name: "More for Grocery". */
  label: string;
  items: PopoverMenuItem[];
  /** "filled": the grey 44 ⋯ of a screen header (D3); "bare" in a list row (D2). */
  look?: "bare" | "filled";
};

/**
 * DS4 Popover menu (D2): a bare ⋯ (44 round, Fill only while open) and a small white card under it,
 * radius 16: 44 items (no name at the top: David, 24 Dec, though D2 draws one) with an icon (R79), and a divider before a red item (Delete). No
 * scrim. Escape, a tap outside or picking an item closes it; the arrow keys move between items. It grows out of the ⋯ and shrinks back into it (R146).
 */
export function PopoverMenu({ label, items, look = "bare" }: Props) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useLayoutEffect(() => {
    const [node, parent] = [menu.current, root.current];
    if (!open || !node || !parent) return;
    return () => void leaveBehind(node, parent, { "animate-menu-in": "animate-menu-out" });
  }, [open]);

  function close(refocus: boolean) {
    setOpen(false);
    if (refocus) button.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") return close(true);
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const all = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    all[(at + step + all.length) % all.length]?.focus();
  }

  // One line each, left-aligned, and the card as wide as its longest item: a fixed width wrapped "Move to
  // another fund" onto two centred lines (audit 24 Dec). The boards' cards are 210 to 236 wide for the
  // same reason, all with 6 padding, items 10 from the edge and a 10 gap.
  const itemClass = (danger: boolean) =>
    `flex h-menu-row w-full items-center gap-2.5 rounded-sm px-2.5 press-fill text-left text-row font-medium whitespace-nowrap ${danger ? "text-danger-fg" : "text-text"} ${focusRing}`;

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`flex size-icon-button items-center justify-center rounded-pill text-text ${look === "bare" ? "-mr-2.5" : ""} ${open || look === "filled" ? "bg-card-raised" : ""} press ${focusRing}`}
      >
        <Icon name="more" />
      </button>
      {open ? (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="absolute top-full right-0 z-30 mt-1 origin-menu animate-menu-in motion-reduce:animate-none w-max min-w-53 rounded-md bg-card p-1.5 shadow-float"
        >
          {items.map((it, i) => (
            <div key={it.label}>
              {it.tone === "danger" && i > 0 ? <div aria-hidden="true" className="mx-2 my-1 h-px bg-border" /> : null}
              {"href" in it ? (
                <Link href={it.href} role="menuitem" onClick={() => close(false)} className={itemClass(it.tone === "danger")}>
                  <Icon name={it.icon} />
                  {it.label}
                </Link>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close(false);
                    it.onSelect();
                  }}
                  className={itemClass(it.tone === "danger")}
                >
                  <Icon name={it.icon} />
                  {it.label}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
