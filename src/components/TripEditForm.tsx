"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { addTripCostAction, bookTripCostAction, updateTripAction } from "@/app/(app)/expenses/trips/actions";
import type { IsoDate } from "@/lib/calc";
import type { Trip, TripCostView } from "@/lib/data/trips";
import { TripForm } from "./TripForm";

type Props = { trip: Trip; costs: TripCostView[]; spentPence: number; today: IsoDate; hasPot: boolean; startWithBudget: boolean; recentFlags: string[] };

/** Edit trip (H4-10, H4-10b): the trip form on a saved trip; its costs change at once, Save changes goes back to the trip. */
export function TripEditForm({ trip, costs, spentPence, today, hasPot, startWithBudget, recentFlags }: Props) {
  const t_ = useI18n().m.trips;
  const router = useRouter();
  const here = `/expenses/trips/${trip.id}`;
  return (
    <TripForm
      initial={{ name: trip.name, place: trip.place ?? "", startDate: trip.startDate, endDate: trip.endDate, flag: trip.flag, budgetPence: trip.budgetPence }}
      startWithBudget={startWithBudget}
      today={today}
      recentFlags={recentFlags}
      submitLabel={t_.saveChanges}
      save={(values) => updateTripAction(trip.id, values)}
      onSaved={() => {
        router.push(here);
        router.refresh();
      }}
      saved={{
        tripId: trip.id,
        costs,
        spentPence,
        today,
        hasPot,
        addCost: async (tripId, cost) => {
          const result = await addTripCostAction(tripId, cost);
          router.refresh();
          return result;
        },
        markBooked: async (costId, paid) => {
          const result = await bookTripCostAction(costId, paid);
          router.refresh();
          return result;
        },
      }}
    />
  );
}
