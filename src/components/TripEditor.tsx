"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createTripAction, deleteTripAction, updateTripAction } from "@/app/(app)/expenses/trips/actions";
import { BottomSheet, ConfirmDialog, IconButton, ListRow, Notice } from "@/components/ui";
import { addDays } from "@/lib/calc";
import type { Trip } from "@/lib/data/trips";
import { TripForm, type TripFormValues } from "./TripForm";

/** The new trip form: creating opens the trip. */
export function NewTripForm({ initial }: { initial: TripFormValues }) {
  const t_ = useI18n().m.trips;
  return (
    <TripForm
      initial={initial}
      save={createTripAction}
      submitLabel={t_.createTrip}
      secondary={{ label: t_.cancel, href: "/expenses/trips" }}
      allowCosts
    />
  );
}

const BUDGET_EVENT = "trip:set-budget";

/** Opens the trip form with the budget switched on, from a "Set a budget" anywhere on the trip's screen. */
export function openTripBudget() {
  window.dispatchEvent(new Event(BUDGET_EVENT));
}

/**
 * A trip's ⋯ options (board J20): edit its name and dates, set a budget (the same form, opened with
 * the budget switched on), add an expense from before it, take out cash (trips with their own
 * money), and delete it after confirming (its expenses stay).
 */
export function TripMenu({ trip }: { trip: Trip }) {
  const { m } = useI18n();
  const t_ = m.trips;
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState<"edit" | "budget" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDeleting] = useTransition();
  const here = `/expenses/trips/${trip.id}`;
  useEffect(() => {
    const onBudget = () => setEditing("budget");
    window.addEventListener(BUDGET_EVENT, onBudget);
    return () => window.removeEventListener(BUDGET_EVENT, onBudget);
  }, []);
  const beforeHref = `/expenses/new?trip=${trip.id}&date=${addDays(trip.startDate, -1)}&returnTo=${encodeURIComponent(here)}`;
  const open = (next: () => void) => {
    setMenu(false);
    next();
  };

  function confirmDelete() {
    setConfirming(false);
    startDeleting(async () => {
      const result = await deleteTripAction(trip.id);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <>
      <IconButton icon="more" label={t_.tripOptions} onClick={() => setMenu(true)} disabled={deleting} />
      {error ? (
        <div role="alert" className="fixed inset-x-4 top-4 z-50">
          <Notice tone="danger">{error}</Notice>
        </div>
      ) : null}

      <BottomSheet open={menu} onClose={() => setMenu(false)} title={trip.name} dismiss="done">
        <ul className="flex flex-col divide-y divide-border">
          <li>
            <ListRow title={t_.menuEdit} chevron={false} onClick={() => open(() => setEditing("edit"))} />
          </li>
          {trip.budgetPence === null ? (
            <li>
              <ListRow title={t_.setBudget} chevron={false} onClick={() => open(() => setEditing("budget"))} />
            </li>
          ) : null}
          <li>
            <ListRow title={t_.menuAddBefore} chevron={false} href={beforeHref} />
          </li>
          {trip.fundId ? (
            <li>
              <ListRow title={m.cash.takeOut} chevron={false} href="/expenses/cash/new" />
            </li>
          ) : null}
          <li>
            <ListRow title={deleting ? t_.deleting : t_.deleteTrip} tone="danger" chevron={false} onClick={() => open(() => setConfirming(true))} />
          </li>
        </ul>
      </BottomSheet>

      <BottomSheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "budget" ? t_.setBudget : t_.editTrip} dismiss="none">
        <TripForm
          key={`${trip.id}-${trip.startDate}-${trip.endDate}-${trip.name}-${editing}`}
          initial={{
            name: trip.name,
            place: trip.place ?? "",
            startDate: trip.startDate,
            endDate: trip.endDate,
            flag: trip.flag,
            budgetPence: trip.budgetPence,
          }}
          startWithBudget={editing === "budget"}
          save={(values) => updateTripAction(trip.id, values)}
          submitLabel={t_.saveTrip}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
          secondary={{ label: t_.cancel, onClick: () => setEditing(null) }}
        />
      </BottomSheet>

      <ConfirmDialog
        open={confirming}
        title={t_.deleteTitle(trip.name)}
        body={t_.deleteBody}
        confirmLabel={t_.deleteTrip}
        cancelLabel={t_.keepIt}
        tone="danger"
        onConfirm={confirmDelete}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
