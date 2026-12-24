"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { createTripAction, deleteTripAction } from "@/app/(app)/expenses/trips/actions";
import { BottomSheet, Button, FormError, Icon, IconButton, focusRing, type IconName } from "@/components/ds";
import { addDays, type IsoDate } from "@/lib/calc";
import type { Trip } from "@/lib/data/trips";
import { TripForm, type TripFormValues } from "./TripForm";

/** The new trip form (H1-3): creating opens the trip. */
export function NewTripForm({ initial, today, recentFlags }: { initial: TripFormValues; today: IsoDate; recentFlags: string[] }) {
  const t_ = useI18n().m.trips;
  return <TripForm initial={initial} save={createTripAction} submitLabel={t_.createTrip} today={today} recentFlags={recentFlags} />;
}

function MenuRow({ icon, label, href, onClick, danger = false }: { icon: IconName; label: string; href?: string; onClick?: () => void; danger?: boolean }) {
  const look = `flex min-h-16 w-full items-center gap-4 text-left text-row ${danger ? "text-danger-fg" : "text-text"} ${focusRing}`;
  const body: ReactNode = (
    <>
      <Icon name={icon} size="md" />
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={look}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={look}>
      {body}
    </button>
  );
}

type MenuProps = {
  trip: Trip;
  /** How many expenses the trip has, for the delete question (H4-7). */
  expenseCount: number;
  /** The trip's pot: what's in it and its own name (H4-7 names it; "Taiwan trip" when "Taiwan" was taken). */
  pot: { balancePence: number; name: string } | null;
};

/**
 * A trip's ⋯ (H4-6): Edit name and dates, Change the budget (or Set a budget), Add an expense from before
 * the trip, and Delete trip, which asks first (H4-7): the expenses stay, just without the trip.
 */
export function TripMenu({ trip, expenseCount, pot }: MenuProps) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const [menu, setMenu] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDeleting] = useTransition();
  const here = `/expenses/trips/${trip.id}`;
  const edit = `${here}/edit`;
  // With no budget, tick ones already in the app (H4-11, R139); with one, add it new until "which plan cost" (X-PC1) is approved.
  const beforeHref =
    trip.budgetPence === null ? `${here}/before` : `/expenses/new?trip=${trip.id}&date=${addDays(trip.startDate, -1)}&returnTo=${encodeURIComponent(here)}`;

  function confirmDelete() {
    startDeleting(async () => {
      const result = await deleteTripAction(trip.id);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <>
      <IconButton icon="more" label={t_.tripOptions} onClick={() => setMenu(true)} disabled={deleting} />
      <BottomSheet open={menu} onClose={() => setMenu(false)} title={trip.name} dismiss="done">
        <ul className="-mt-2 flex flex-col divide-y divide-border-line border-t border-border-line">
          <li>
            <MenuRow icon="edit" label={t_.menuEdit} href={edit} />
          </li>
          <li>
            <MenuRow icon="target" label={trip.budgetPence === null ? t_.setBudget : t_.changeBudget} href={`${edit}?budget=1`} />
          </li>
          <li>
            <MenuRow icon="plane" label={t_.menuAddBefore} href={beforeHref} />
          </li>
          <li>
            <MenuRow
              icon="trash"
              label={t_.deleteTrip}
              danger
              onClick={() => {
                setMenu(false);
                setConfirming(true);
              }}
            />
          </li>
        </ul>
      </BottomSheet>
      <BottomSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t_.deleteQuestion(trip.name)}
        role="alertdialog"
        dismiss="none"
        description={[t_.deleteStay(expenseCount), pot !== null && pot.balancePence > 0 ? t_.deletePot(fmt.money(pot.balancePence), pot.name) : null].filter(Boolean).join(" ")}
      >
        {error ? <FormError>{error}</FormError> : null}
        <div className="flex flex-col gap-2">
          <Button size="bottom" variant="danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? t_.deleting : t_.deleteTrip}
          </Button>
          <Button size="bottom" variant="text" onClick={() => setConfirming(false)}>
            {m.common.keepIt}
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
