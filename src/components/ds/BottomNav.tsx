"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { AddMenu } from "./AddMenu";
import { Fab } from "./Fab";
import { focusRing } from "./focus";
import { isFocusedRoute } from "./focusedRoutes";
import { Icon, type IconName } from "./Icon";

const tabs: { href: string; key: "expenses" | "budget" | "settings"; icon: IconName; filled: IconName }[] = [
  { href: "/expenses", key: "expenses", icon: "pie", filled: "pie-filled" },
  { href: "/budget", key: "budget", icon: "gauge", filled: "gauge-filled" },
  { href: "/settings", key: "settings", icon: "settings", filled: "settings-filled" },
];

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * DS4 Bottom nav (R80): three tabs in a floating pill, 278 × 64, the selected tab in brand tint with
 * its icon filled, and the + to its right. Hidden on focused screens (forms) so nothing covers Save.
 * Changing tab (MX7): the tint pill slides across, the new filled icon pops in, and a tab shrinks
 * while pressed; the timings are tokens and none of it runs with reduced motion.
 */
export function BottomNav({
  onTrip = false,
  inline = false,
  path,
}: {
  onTrip?: boolean;
  /** In the flow, for the design gallery. */
  inline?: boolean;
  /** The path whose tab is selected, for the design gallery; the current path when left out. */
  path?: string;
}) {
  const { m } = useI18n();
  const current = usePathname();
  const pathname = path ?? current;
  const [open, setOpen] = useState(false);
  const plus = useRef<HTMLDivElement>(null);
  const selected = pathname === null ? -1 : tabs.findIndex((tab) => isCurrent(pathname, tab.href));
  // The pop plays when the selected tab changes, not on the first paint.
  const [shown, setShown] = useState(selected);
  const [popped, setPopped] = useState(false);
  if (shown !== selected) {
    setShown(selected);
    setPopped(selected !== -1);
  }
  if (pathname !== null && isFocusedRoute(pathname)) return null;

  const close = () => {
    setOpen(false);
    plus.current?.querySelector("button")?.focus();
  };

  return (
    <nav
      aria-label={m.shell.mainNav}
      className={`${inline ? "" : "fixed inset-x-4 bottom-safe z-30 mx-auto"} flex max-w-phone items-center justify-between gap-3`}
    >
      <div className="relative grid h-fab w-nav min-w-0 grid-cols-3 items-center rounded-pill bg-card p-1 shadow-float">
        {selected === -1 ? null : (
          // One column wide, so translateX(100%) moves it exactly one tab.
          <div aria-hidden="true" className="pointer-events-none absolute inset-1 grid grid-cols-3">
            <span data-tab-pill className="tab-slide rounded-pill bg-accent-tint" style={{ transform: `translateX(${selected * 100}%)` }} />
          </div>
        )}
        {tabs.map((tab, i) => {
          const current = i === selected;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={current ? "page" : undefined}
              className={`tab-press relative flex h-13.5 min-w-0 flex-col items-center justify-center gap-0.5 rounded-pill text-micro font-semibold ${
                current ? "text-accent-tint-ink" : "text-text"
              } ${focusRing}`}
            >
              <span
                key={current ? "filled" : "outline"}
                data-tab-icon
                className={current && popped ? "animate-tab-pop motion-reduce:animate-none" : undefined}
              >
                <Icon name={current ? tab.filled : tab.icon} size="sm" />
              </span>
              <span className="max-w-full truncate px-1">{m.shell.tabs[tab.key]}</span>
            </Link>
          );
        })}
      </div>
      <div ref={plus}>
        <Fab label={m.shell.addExpense} expanded={open} onClick={() => setOpen(true)} />
      </div>
      <AddMenu open={open} onClose={close} onTrip={onTrip} />
    </nav>
  );
}
