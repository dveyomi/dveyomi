"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { useId, useState, useSyncExternalStore } from "react";
import { Card, Icon, IconButton } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { flagFor } from "@/lib/calc";

const KEY = "fund-trip-prompt:kept:";

function kept(id: string): boolean {
  try {
    return window.localStorage.getItem(KEY + id) === "1";
  } catch {
    return false;
  }
}

/**
 * "Is Taiwan a trip?" (board T1f): a one-time card on the Saving tab for the first saving fund
 * named like a place. Make it a trip opens the conversion; Keep as a fund (or ✕) hides it for that
 * fund on this device.
 */
const noSubscribe = () => () => {};

export function FundTripPrompt({ funds }: { funds: { id: string; name: string; kind: "saving" | "trip" }[] }) {
  const { m } = useI18n();
  const t_ = m.trips;
  const headingId = useId();
  // Read after mounting: the server can't see this device's choice.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [hiddenNow, setHidden] = useState<Set<string>>(new Set());
  const fund = ready ? funds.find((f) => f.kind === "saving" && !hiddenNow.has(f.id) && !kept(f.id) && flagFor(f.name) !== null) : undefined;
  if (!fund) return null;

  function keep() {
    try {
      window.localStorage.setItem(KEY + fund!.id, "1");
    } catch {
      // Private browsing: it's hidden until the page reloads.
    }
    setHidden((h) => new Set([...(h ?? []), fund!.id]));
  }

  const button = `flex h-12 items-center justify-center rounded-pill px-3.5 text-row font-semibold whitespace-nowrap ${focusRing}`;
  return (
    <Card as="section" className="relative flex flex-col gap-3">
      <div role="region" aria-labelledby={headingId} className="flex flex-col gap-3">
        <div className="absolute top-1 right-1">
          <IconButton icon="close" label={m.tripPrompt.dismiss} onClick={keep} />
        </div>
        <div className="flex flex-col items-center gap-1.5 px-6 pt-1 text-center">
          <span aria-hidden className="flex size-12 items-center justify-center rounded-pill bg-accent-tint text-accent-tint-ink">
            <Icon name="plane" />
          </span>
          <h2 id={headingId} className="text-heading font-semibold text-text">
            {t_.fundIsTrip(fund.name)}
          </h2>
          <p className="text-body text-muted">{t_.fundIsTripBody}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={keep} className={`${button} bg-card-raised text-text`}>
            {t_.keepAsFund}
          </button>
          <Link href={`/budget/funds/${fund.id}/trip`} className={`${button} bg-accent text-accent-ink`}>
            {t_.makeItTrip}
          </Link>
        </div>
      </div>
    </Card>
  );
}
