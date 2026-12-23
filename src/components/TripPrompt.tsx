"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import type { IsoDate } from "@/lib/calc";
import { awayTripToRecord, promptKey, suggestedTrip, tripPrompt, type CurrentTrip } from "@/lib/trips";
import { Button, FieldError, IconButton, IconCircle } from "@/components/ds";
import { bannerSurface } from "@/components/ds/BannerCard";

const STORAGE_PREFIX = "trip-prompt:";

/** Whether `key` was stored on this device. Storage can be blocked (private windows, previews): the prompt then just shows until dismissed on this page. */
function isStored(key: string): boolean {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + key) !== null;
  } catch {
    return false;
  }
}
function remember(key: string) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, "1");
  } catch {
    // Not critical: a dismissed prompt shows again next visit; a missed "away" only skips "Back home?".
  }
}
const awayKey = (tripId: string) => `away:${tripId}`;

type TripPromptProps = {
  /** The browser's IANA zone. Only zones are compared; the device's location is never asked for. */
  deviceZone: string;
  /** The profile's home zone. */
  homeZone: string;
  today: IsoDate;
  /** The trip whose dates include today, if any. */
  currentTrip: CurrentTrip | null;
  /** The next trip's start after today, if any: the suggested trip ends before it. */
  nextTripStart: IsoDate | null;
  /** Ends `id` today (a server action). */
  endTrip: (id: string) => Promise<{ error?: string }>;
};

/**
 * "Are you travelling? Start a trip?" when the device zone differs from the
 * home zone and no trip covers today (once per zone; it goes by itself once a
 * trip covers today), and "Back home? End your trip?" when back in the home
 * zone during a trip this device was away for (once per trip). Being away
 * during a trip is remembered on this device (localStorage, "away:<trip id>").
 * Floats above the phone nav; bottom right on desktop.
 */
export function TripPrompt({ deviceZone, homeZone, today, currentTrip, nextTripStart, endTrip }: TripPromptProps) {
  const router = useRouter();
  const headingId = useId();
  const [hidden, setHidden] = useState(false);
  const { m } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [ending, startEnding] = useTransition();
  const away = awayTripToRecord({ deviceZone, homeZone, currentTrip });
  useEffect(() => {
    if (away) remember(awayKey(away));
  }, [away]);
  const state = tripPrompt({
    deviceZone,
    homeZone,
    today,
    currentTrip,
    dismissed: isStored,
    wasAway: (tripId) => isStored(awayKey(tripId)),
  });
  if (!state || hidden) return null;

  const key = promptKey(state);
  function dismiss() {
    remember(key);
    setHidden(true);
  }
  function end(id: string) {
    startEnding(async () => {
      const result = await endTrip(id);
      if (result.error) return setError(result.error);
      dismiss();
      router.refresh();
    });
  }

  const suggestion = state.kind === "start" ? suggestedTrip(state.zone, today, nextTripStart) : null;
  const newTripHref = suggestion
    ? `/expenses/trips/new?${new URLSearchParams({ place: suggestion.place, start: suggestion.start, end: suggestion.end })}`
    : "";

  return (
    <section
      aria-labelledby={headingId}
      className="fixed inset-x-4 bottom-nav-clearance z-20 mx-auto max-w-phone md:inset-x-auto md:right-8 md:bottom-8 md:w-96"
    >
      {/* No board draws it: a card that asks a question takes the banner card's surface (design-system-rules §9). */}
      <div data-banner className={`flex flex-col gap-3 p-4 ${bannerSurface}`}>
        <div className="flex items-start gap-3">
          <IconCircle icon="plane" tone="brand" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id={headingId} className="text-row font-semibold text-text">
              {state.kind === "start" ? m.tripPrompt.startTitle : m.tripPrompt.endTitle}
            </h2>
            <p className="text-caption text-muted">
              {state.kind === "start"
                ? m.tripPrompt.startBody
                : m.tripPrompt.endBody(state.trip.name)}
            </p>
          </div>
          <IconButton icon="close" tone="plain" label={m.tripPrompt.dismiss} onClick={dismiss} />
        </div>
        {error ? (
          <FieldError announce>
            {error}
          </FieldError>
        ) : null}
        <div className="flex gap-2">
          <Button size="card" variant="tonal" className="flex-1" onClick={dismiss}>
            {m.tripPrompt.notNow}
          </Button>
          {state.kind === "start" ? (
            <Button size="card" variant="primary" className="flex-1" href={newTripHref}>
              {m.tripPrompt.start}
            </Button>
          ) : (
            <Button size="card" variant="primary" className="flex-1" onClick={() => end(state.trip.id)} disabled={ending}>
              {ending ? m.tripPrompt.ending : m.tripPrompt.end}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
