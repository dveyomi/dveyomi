"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";
import { focusRing } from "./focus";

export type PopoverMenuItem =
  | { label: string; icon: IconName; href: string; tone?: "danger" }
  | { label: string; icon: IconName; onSelect: () => void; tone?: "danger" };

type PopoverMenuProps = {
  /** The ⋯ button's accessible name, e.g. "More for Grocery". */
  label: string;
  /** Small heading at the top of the menu, e.g. the category's name. */
  title?: string;
  items: PopoverMenuItem[];
};

/**
 * A ⋯ button (44px) that opens a small menu just under it: an optional heading, then
 * 44px items, with a divider before a danger item. Escape, a tap outside or picking an
 * item closes it; the arrow keys move between items.
 */
export function PopoverMenu({ label, title, items }: PopoverMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
  }, [open]);

  function close(refocus: boolean) {
    setOpen(false);
    if (refocus) button.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return close(true);
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const all = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    all[(at + step + all.length) % all.length]?.focus();
  }

  const item = (danger?: boolean) =>
    `flex h-11 w-full items-center gap-2.5 rounded-sm px-3 text-row font-medium hover:bg-card-raised ${
      danger ? "text-danger-fg" : "text-text"
    } ${focusRing}`;

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        className={`flex size-11 items-center justify-center rounded-field text-muted ${open ? "bg-card-raised" : ""} ${focusRing}`}
      >
        <Icon name="more" />
      </button>
      {open ? (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => close(false)}
            className="fixed inset-0 z-20 cursor-default bg-text/20"
          />
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label={title ?? label}
            onKeyDown={onKeyDown}
            className="absolute top-full right-0 z-30 mt-1 w-50 rounded-md bg-card p-1.5 shadow-float motion-safe:animate-pop"
          >
            {title ? <p className="px-3 pt-2 pb-1.5 text-micro font-semibold text-muted">{title}</p> : null}
            {items.map((it, i) => (
              <div key={it.label}>
                {it.tone === "danger" && i > 0 ? <div className="mx-2 my-1 h-px bg-border" /> : null}
                {"href" in it ? (
                  <Link href={it.href} role="menuitem" onClick={() => close(false)} className={item(it.tone === "danger")}>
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
                    className={item(it.tone === "danger")}
                  >
                    <Icon name={it.icon} />
                    {it.label}
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
