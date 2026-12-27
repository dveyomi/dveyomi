"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { markAdded } from "@/components/ds";
import { addedIn } from "@/lib/addedLink";

/**
 * Saving a new expense goes back with its id in the link (R148). This takes it out again, so a reload or a
 * shared link doesn't carry it, and lets the row know. Renders nothing.
 */
export function JustAddedFromLink() {
  const pathname = usePathname();
  useEffect(() => {
    const id = addedIn(window.location.hash);
    if (!id) return;
    markAdded([id]);
    // null, not the current state: that is how Next learns the address changed, or it would put the id back.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [pathname]);
  return null;
}
