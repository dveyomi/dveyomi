"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { markAdded, Toast } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { isIsoDate } from "@/lib/validation/expense";
import { VOICE_LAST } from "./VoiceEntry";

type Saved = { count: number; totalPence: number; on: string | null; toTrip: number | null; toBudget: number };
const KEYS = ["saved", "total", "on", "toTrip", "toBudget"];

/**
 * The saved toast after Add by voice (R50): on Expenses "6 expenses saved · £94.84 / They're in Recent, dated
 * Sat 12 Dec" (B1s); on the trip's Expenses tab "8 to your Taiwan trip · 1 to your budget" (H3-11s). Read
 * once from the address, which then loses it, so a reload doesn't show it again. Undo, when this browser
 * kept the rows, goes back to the check screen (C13), which removes what was saved.
 */
export function VoiceSavedToast({ tripName }: { tripName?: string }) {
  const { m, fmt } = useI18n();
  const v = m.voice;
  const router = useRouter();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [ids, setIds] = useState<string[]>([]);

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
      const kept = Array.isArray(last?.ids) ? last.ids.filter((id): id is string => typeof id === "string") : [];
      setIds(kept);
      markAdded(kept);
    } catch {
      // No Undo without the kept rows.
    }
    for (const key of KEYS) url.searchParams.delete(key);
    window.history.replaceState(window.history.state, "", url);
  }, []);

  if (!saved) return null;

  // The check screen removes what was saved and shows the rows again (C13); a delete that fails is said
  // there, in red with Try again, not in a toast (R131; David, 22 Dec).
  function undo() {
    try {
      const last = JSON.parse(window.sessionStorage.getItem(VOICE_LAST) ?? "null") as Record<string, unknown> | null;
      window.sessionStorage.setItem(VOICE_LAST, JSON.stringify({ ...last, ids, undo: true }));
    } catch {
      return;
    }
    router.push("/expenses/voice?again=1");
  }

  const subline =
    saved.toTrip !== null && tripName
      ? v.savedSplit(saved.toTrip, tripName, saved.toBudget)
      : saved.on
        ? v.savedOn(fmt.shortDate(saved.on))
        : v.savedRecent;
  return <Toast key="saved" message={v.savedToast(saved.count, fmt.money(saved.totalPence))} subline={subline} onUndo={ids.length > 0 ? undo : undefined} />;
}
