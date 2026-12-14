"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { useId, useState, useSyncExternalStore } from "react";
import { Card, Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { daysBetween, type IsoDate } from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";

const KEY = "abroad-prompt:not-now:";
/** "Not now" quiets it for this currency for two weeks. */
const QUIET_DAYS = 14;

type CashTxn = { id: string; date: IsoDate; paidWith: "card" | "cash"; cash: { currency: string; amount: number } | null };

function quietUntil(currency: string): string | null {
  try {
    return window.localStorage.getItem(KEY + currency);
  } catch {
    return null;
  }
}

/**
 * "Spending abroad?" (board T1e): after a cash expense in another currency in the last week, on a
 * day no trip covers, offer Add a trip starting that day. Not now quiets it for that currency.
 */
const noSubscribe = () => () => {};

export function AbroadPrompt({ txns, trips, today }: { txns: CashTxn[]; trips: { startDate: IsoDate; endDate: IsoDate }[]; today: IsoDate }) {
  const { m, locale } = useI18n();
  const t_ = m.trips;
  const headingId = useId();
  // Only in the browser: the server can't see this device's "Not now".
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [quiet, setQuiet] = useState<Set<string>>(new Set());
  if (!ready) return null;

  const latest = txns
    .filter((t) => t.paidWith === "cash" && t.cash && daysBetween(t.date, today) >= 0 && daysBetween(t.date, today) <= 7)
    .filter((t) => !trips.some((trip) => trip.startDate <= t.date && t.date <= trip.endDate))
    .filter((t) => {
      const until = quietUntil(t.cash!.currency);
      return !quiet.has(t.cash!.currency) && !(until && until >= today);
    })
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!latest?.cash) return null;
  const currency = latest.cash.currency;

  function notNow() {
    const until = new Date(`${today}T00:00:00Z`);
    until.setUTCDate(until.getUTCDate() + QUIET_DAYS);
    try {
      window.localStorage.setItem(KEY + currency, until.toISOString().slice(0, 10));
    } catch {
      // Private browsing: quiet until the page reloads.
    }
    setQuiet((q) => new Set([...q, currency]));
  }

  const button = `flex h-12 items-center justify-center rounded-pill px-3.5 text-row font-semibold whitespace-nowrap ${focusRing}`;
  return (
    <Card as="section" className="flex flex-col gap-3">
      <div role="region" aria-labelledby={headingId} className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-1.5 px-2 pt-1 text-center">
          <span aria-hidden className="flex size-12 items-center justify-center rounded-pill bg-accent-tint text-accent-tint-ink">
            <Icon name="plane" />
          </span>
          <h2 id={headingId} className="text-heading font-semibold text-text">
            {t_.abroadTitle}
          </h2>
          <p className="text-body text-muted">{t_.abroadBody(formatLocal(latest.cash.amount, currency, locale))}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={notNow} className={`${button} bg-card-raised text-text`}>
            {t_.notNowShort}
          </button>
          <Link href={`/expenses/trips/new?start=${latest.date}`} className={`${button} bg-accent text-accent-ink`}>
            {t_.addTrip}
          </Link>
        </div>
      </div>
    </Card>
  );
}
