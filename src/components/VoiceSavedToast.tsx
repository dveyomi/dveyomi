"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { removeExpenseAction } from "@/app/(app)/expenses/actions";
import { Toast } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { isIsoDate } from "@/lib/validation/expense";
import { VOICE_LAST } from "./VoiceEntry";

type Saved = { count: number; totalPence: number; on: string | null; toTrip: number | null; toBudget: number };
const KEYS = ["saved", "total", "on", "toTrip", "toBudget"];

/**
 * The saved toast after Add by voice (R50): on Expenses "6 expenses saved · £94.84 / They're in Recent, dated
 * Sat 12 Dec" (B1s); on the trip's Expenses tab "8 to your Taiwan trip · 1 to your budget" (H3-11s). Read
 * once from the address, which then loses it, so a reload doesn't show it again. Undo removes what was saved
 * and goes back to the check screen (C13), when this browser kept the rows; a delete that fails stops it
 * and says so.
 */
export function VoiceSavedToast({ tripName }: { tripName?: string }) {
  const { m, fmt } = useI18n();
  const v = m.voice;
  const router = useRouter();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  // How many the first Undo had to remove, and why it stopped, once a delete fails.
  // `tries` keys the toast, so each failure shows as a new one (Undo closes the toast it is on).
  const [stopped, setStopped] = useState<{ error: string; total: number; tries: number } | null>(null);
  const [, startUndo] = useTransition();

  useEffect(() => {
    const url = new URL(window.location.href);
    const count = Number(url.searchParams.get("saved"));
    const totalPence = Number(url.searchParams.get("total"));
    if (!Number.isInteger(count) || count <= 0 || !Number.isInteger(totalPence)) return;
    const on = url.searchParams.get("on");
    const toTrip = url.searchParams.get("toTrip");
    // Reading the address once: the toast belongs to this visit.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved({ count, totalPence, on: on && isIsoDate(on) ? on : null, toTrip: toTrip === null ? null : Number(toTrip), toBudget: Number(url.searchParams.get("toBudget") ?? 0) });
    try {
      const last = JSON.parse(window.sessionStorage.getItem(VOICE_LAST) ?? "null") as { ids?: unknown } | null;
      if (Array.isArray(last?.ids)) setIds(last.ids.filter((id): id is string => typeof id === "string"));
    } catch {
      // No Undo without the kept rows.
    }
    for (const key of KEYS) url.searchParams.delete(key);
    window.history.replaceState(window.history.state, "", url);
  }, []);

  if (!saved) return null;

  // Stops at the first delete that fails, keeping the ones left for another try; the check screen opens
  // only once every one is gone, so saving again there can't make a second copy.
  function undo() {
    startUndo(async () => {
      const total = stopped?.total ?? ids.length;
      for (const [i, id] of ids.entries()) {
        const { error, gone } = await removeExpenseAction(id);
        // One already deleted elsewhere is as good as removed.
        if (error && !gone) {
          setIds(ids.slice(i));
          setStopped((was) => ({ error, total, tries: (was?.tries ?? 0) + 1 }));
          return;
        }
      }
      router.push("/expenses/voice?again=1");
    });
  }

  if (stopped) {
    // An error you can act on stays until you try again (R131 keeps errors from timing out).
    return <Toast key={`stopped-${stopped.tries}`} error message={stopped.error} subline={v.undoStopped(stopped.total - ids.length, stopped.total)} onUndo={undo} />;
  }

  const subline =
    saved.toTrip !== null && tripName
      ? v.savedSplit(saved.toTrip, tripName, saved.toBudget)
      : saved.on
        ? v.savedOn(fmt.shortDate(saved.on))
        : v.savedRecent;
  return <Toast key="saved" message={v.savedToast(saved.count, fmt.money(saved.totalPence))} subline={subline} onUndo={ids.length > 0 ? undo : undefined} />;
}
