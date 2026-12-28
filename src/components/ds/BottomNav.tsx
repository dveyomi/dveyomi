"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { AddMenu } from "./AddMenu";
import { Fab } from "./Fab";
import { focusRing } from "./focus";
import { isFocusedRoute } from "./focusedRoutes";
import { haptic } from "./haptic";
import { Icon, type IconName } from "./Icon";

const tabs: { href: string; key: "expenses" | "budget" | "settings"; icon: IconName; filled: IconName }[] = [
  { href: "/expenses", key: "expenses", icon: "pie", filled: "pie-filled" },
  { href: "/budget", key: "budget", icon: "gauge", filled: "gauge-filled" },
  { href: "/settings", key: "settings", icon: "settings", filled: "settings-filled" },
];

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The add screens are the +'s place, not the Expenses tab's: there the + is marked and no tab is. */
const ADD_PATHS = ["/expenses/new", "/expenses/voice"];

/** Tailwind's md breakpoint, where the nav becomes the left rail. */
const RAIL = "(min-width: 768px)";

type BarProps = {
  /** The path whose tab is selected; null while a route with an unknown param prerenders (no tab current). */
  pathname: string | null;
  /** The trip running today: the + menu's Add manually reads "Add to Taiwan trip" (R31, H3-3). */
  trip?: string | null;
  /** In the flow, for the design gallery. */
  inline?: boolean;
};

/**
 * DS4 Bottom nav (R80): three tabs in a floating pill, 278 × 64, the selected tab in brand tint with
 * its icon filled, and the + to its right. Hidden on focused screens (forms) so nothing covers Save.
 * Changing tab (MX7): the tint pill slides across, the new filled icon pops in, a tab shrinks while
 * pressed and its icon squeezes, and a light haptic tap where the browser has one; the timings are
 * tokens and none of the motion runs with reduced motion. It lives in the persistent (app) layout, so
 * it stays mounted across tab changes (a remount loses the slide and the pop).
 * From 768 px it is the left rail: the app's name, the tabs in a column, then Add expense, whose menu
 * drops down under it; the rail stays on focused screens. On the add screens the + is marked, not a tab.
 */
export function BottomNav({ path, ...props }: Omit<BarProps, "pathname"> & { path?: string }) {
  const current = usePathname();
  return <BottomNavBar pathname={path ?? current} {...props} />;
}

/** The nav for a known pathname (BottomNav reads it from the router). */
export function BottomNavBar({ pathname, trip = null, inline = false }: BarProps) {
  const { m } = useI18n();
  // Where the + menu is open: over the phone screen, or dropped down under Add expense on the rail.
  const [open, setOpen] = useState<"phone" | "rail" | null>(null);
  const plus = useRef<HTMLDivElement>(null);
  const adding = pathname !== null && ADD_PATHS.includes(pathname);
  const selected = pathname === null || adding ? -1 : tabs.findIndex((tab) => isCurrent(pathname, tab.href));
  // The pop plays when the selected tab changes, not on the first paint.
  const [shown, setShown] = useState(selected);
  const [popped, setPopped] = useState(false);
  if (shown !== selected) {
    setShown(selected);
    setPopped(selected !== -1);
  }
  const focused = pathname !== null && isFocusedRoute(pathname);

  const close = () => {
    setOpen(null);
    plus.current?.querySelector("button")?.focus();
  };
  const toggle = () => {
    if (open) return close();
    setOpen(!inline && window.matchMedia?.(RAIL).matches ? "rail" : "phone");
  };

  // The rail's drop-down has no scrim: a press anywhere outside Add expense and its menu closes it.
  useEffect(() => {
    if (open !== "rail") return;
    const onDown = (event: PointerEvent) => {
      if (!plus.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const place = inline
    ? "flex"
    : `stays-put fixed inset-x-4 bottom-safe z-30 mx-auto ${focused ? "hidden md:flex" : "flex"} md:inset-x-auto md:top-0 md:bottom-0 md:left-0 md:mx-0 md:w-60 md:max-w-none md:flex-col md:items-stretch md:justify-start md:gap-6 md:border-r md:border-border md:bg-card md:px-4 md:py-6`;

  return (
    <nav aria-label={m.shell.mainNav} className={`${place} max-w-phone items-center justify-between gap-3`}>
      <p translate="no" className="hidden px-3 text-row font-semibold text-text md:block">
        Personal Finance OS
      </p>
      <div className="relative grid h-fab w-nav min-w-0 grid-cols-3 items-center rounded-pill bg-card p-1 shadow-float md:h-auto md:w-full md:grid-cols-1 md:gap-1 md:rounded-none md:p-0 md:shadow-none">
        {selected === -1 ? null : (
          // One column wide, so translateX(100%) moves it exactly one tab.
          <div aria-hidden="true" className="pointer-events-none absolute inset-1 grid grid-cols-3 md:hidden">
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
              onClick={() => {
                if (!current) haptic();
              }}
              className={`tab-press relative flex h-13.5 min-w-0 flex-col items-center justify-center gap-0.5 rounded-pill text-micro font-semibold md:h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-row ${
                current ? "text-accent-tint-ink md:bg-accent-tint" : "text-text md:hover:bg-card-raised"
              } ${focusRing}`}
            >
              {/* The press squeezes this wrapper; the pop is on its child, so its held end never cancels the squeeze (MX7: .ic and .f). */}
              <span data-tab-icon className="inline-flex">
                <span
                  key={current ? "filled" : "outline"}
                  data-tab-pop
                  className={`inline-flex ${current && popped ? "animate-tab-pop motion-reduce:animate-none" : ""}`}
                >
                  <Icon name={current ? tab.filled : tab.icon} size="sm" />
                </span>
              </span>
              <span className="max-w-full truncate px-1 md:px-0">{m.shell.tabs[tab.key]}</span>
            </Link>
          );
        })}
      </div>
      <div ref={plus} className="relative md:w-full">
        <Fab label={m.shell.addExpense} expanded={open !== null} active={adding} onClick={toggle} rail={!inline} />
        <AddMenu open={open !== null} rail={open === "rail"} onClose={close} trip={trip} />
      </div>
    </nav>
  );
}
