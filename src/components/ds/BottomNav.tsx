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

const tabs: { href: string; key: "expenses" | "budget" | "settings"; icon: IconName }[] = [
  { href: "/expenses", key: "expenses", icon: "pie" },
  { href: "/budget", key: "budget", icon: "gauge" },
  { href: "/settings", key: "settings", icon: "settings" },
];

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * DS4 Bottom nav (R80): three tabs in a floating pill, 278 × 64, the selected tab in brand tint, and the
 * + to its right. Hidden on focused screens (forms) so nothing covers Save.
 */
export function BottomNav({ onTrip = false, inline = false }: { onTrip?: boolean; /** In the flow, for the design gallery. */ inline?: boolean }) {
  const { m } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const plus = useRef<HTMLDivElement>(null);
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
      <div className="grid h-fab w-nav min-w-0 grid-cols-3 items-center rounded-pill bg-card p-1 shadow-float">
        {tabs.map((tab) => {
          const current = pathname !== null && isCurrent(pathname, tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={current ? "page" : undefined}
              className={`flex h-13.5 min-w-0 flex-col items-center justify-center gap-0.5 rounded-pill text-micro font-semibold ${
                current ? "bg-accent-tint text-accent-tint-ink" : "text-text"
              } ${focusRing}`}
            >
              <Icon name={tab.icon} size="sm" />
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
