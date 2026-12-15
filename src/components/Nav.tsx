"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { useI18n } from "@/i18n/client";

const ADD_HREF = "/expenses/new";
const VOICE_HREF = "/expenses/voice";

const tabs: { href: string; key: "expenses" | "budget" | "settings"; icon: IconName }[] = [
  { href: "/expenses", key: "expenses", icon: "pie" },
  { href: "/budget", key: "budget", icon: "gauge" },
  { href: "/settings", key: "settings", icon: "settings" },
];

/**
 * Focused screens with their own close: the add/edit expense form
 * (/expenses/new, /expenses/<uuid>), new and edit category (/budget/categories/new,
 * /budget/<uuid>/edit), new and edit fund or debt (/budget/funds|debts/new, …/<uuid>/edit), new trip and take out / edit cash, the period-end review (/review) and the CSV import (/settings/import). Other /expenses/* pages keep the nav.
 */
const FOCUSED = /^\/(?:expenses\/(?:new|voice|trips\/new|cash\/(?:new|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})|budget\/(?:categories\/new|(?:funds|debts)\/(?:new|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/edit)|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/edit)|review|settings\/(?:import|feedback))$/i;

/** Whether `pathname` is a focused screen (no phone nav; TimezoneSync's prompt stays away too). */
export function isFocusedRoute(pathname: string): boolean {
  return FOCUSED.test(pathname);
}

function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Main navigation, in one DOM order for every width: Expenses, Budget,
 * Settings, then +. Under 768px it floats above the bottom edge as a pill of
 * three tabs with a round + beside it. From 768px it is a left rail with
 * "Add expense" under the tabs. On a focused screen (the expense form at
 * /expenses/new and /expenses/[id], , /review, /settings/import and /settings/feedback) the phone pill and + are hidden: it has its own close
 * and save. The desktop rail stays.
 */
export function Nav({ trip }: { trip?: string | null }) {
  return <NavBar pathname={usePathname()} trip={trip} />;
}

/**
 * The navigation for a known pathname. With `null` (the Suspense fallback while
 * a route with an unknown dynamic param prerenders) no link is marked current.
 */
export function NavBar({ pathname, trip = null }: { pathname: string | null; trip?: string | null }) {
  const { m } = useI18n();
  const adding = pathname === ADD_HREF || pathname === VOICE_HREF;
  const onForm = pathname !== null && isFocusedRoute(pathname);

  return (
    <nav
      aria-label={m.shell.mainNav}
      className={`fixed inset-x-4 bottom-safe z-30 ${onForm ? "hidden md:flex" : "flex"} items-stretch gap-3 md:inset-x-auto md:top-0 md:bottom-0 md:left-0 md:w-60 md:flex-col md:justify-start md:gap-6 md:border-r md:border-border md:bg-card md:px-4 md:py-6`}
    >
      <p translate="no" className="hidden px-3 text-body font-semibold text-text md:block">
        Personal Finance OS
      </p>
      <ul className="flex flex-1 items-stretch rounded-pill bg-card p-1 shadow-float md:flex-none md:flex-col md:gap-1 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none">
        {tabs.map((tab) => {
          const current = pathname !== null && !adding && isCurrent(pathname, tab.href);
          return (
            <li key={tab.href} className="flex flex-1 md:flex-none">
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-pill text-micro font-semibold transition-colors md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-body ${focusRing} ${
                  current ? "bg-accent-tint text-accent-tint-ink" : "text-muted hover:text-text md:hover:bg-card-raised"
                }`}
              >
                <Icon name={tab.icon} />
                <span>{m.shell.tabs[tab.key]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <AddMenu active={adding} trip={trip} />
    </nav>
  );
}

/**
 * The + button (§5.7): pressing it swells it, releasing springs it back and
 * pops up Add by voice (nearest the thumb) and Add manually, each bouncing in a
 * moment after the other. Tapping + again, the dimmed screen or Escape closes it.
 */
function AddMenu({ active, trip }: { active: boolean; trip: string | null }) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const plus = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) plus.current?.focus();
  };
  const option = (primary: boolean) =>
    `flex h-12 items-center gap-2.5 rounded-pill px-4.5 text-row font-semibold whitespace-nowrap shadow-float motion-safe:animate-pop ${focusRing} ${
      primary ? "bg-inverse text-accent-ink" : "border border-border bg-card text-text"
    }`;
  return (
    <div className="relative flex shrink-0 self-center md:w-full">
      {open ? (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => close(false)}
            className="fixed inset-0 -z-10 cursor-default bg-text/40 motion-safe:animate-[fade_150ms_ease-out] md:hidden"
          />
          <div
            id={menuId}
            role="group"
            aria-label={m.voice.menu}
            onKeyDown={(e) => {
              if (e.key === "Escape") close(true);
            }}
            className="absolute right-0 bottom-full mb-4 flex flex-col items-end gap-2.5 md:top-full md:right-auto md:bottom-auto md:left-0 md:mt-2 md:mb-0 md:items-start"
          >
            <Link href="/settings/import" onClick={() => setOpen(false)} className={option(false)} style={{ animationDelay: "120ms" }}>
              <Icon name="upload" />
              {m.overview.importFromFile}
            </Link>
            <Link href={ADD_HREF} onClick={() => setOpen(false)} className={option(false)} style={{ animationDelay: "60ms" }}>
              <Icon name="edit" />
              {trip ? m.voice.toTrip(trip) : m.voice.manually}
            </Link>
            <Link href={VOICE_HREF} onClick={() => setOpen(false)} className={option(true)}>
              <span className="text-accent-inverse">
                <Icon name="mic" />
              </span>
              {m.voice.byVoice}
            </Link>
          </div>
        </>
      ) : null}
      <button
        ref={plus}
        type="button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-active={active ? "" : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`flex size-15 shrink-0 items-center justify-center gap-2 rounded-pill bg-linear-145 from-fab-from via-fab-via to-fab-to font-semibold text-accent-ink shadow-float transition-[filter,transform] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-120 md:h-11 md:w-full md:bg-accent md:bg-none md:shadow-none ${focusRing} ${
          active || open ? "brightness-90" : "hover:brightness-110"
        }`}
      >
        {/* size-15 = the pill's height: min-h-13 tab + p-1 either side. */}
        <Icon name="plus" size="xl" />
        <span className="sr-only md:not-sr-only">{m.shell.addExpense}</span>
      </button>
    </div>
  );
}
