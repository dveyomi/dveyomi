"use client";

import { Icon } from "@/components/ui";

/** A trip's flag, or a plane for none: the round mark trips show everywhere. */
export function TripFlag({ flag, size = "md" }: { flag: string | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-12 text-stat" : "size-10 text-heading";
  return (
    <span aria-hidden className={`flex ${box} shrink-0 items-center justify-center rounded-pill bg-card-raised leading-none`}>
      {flag ?? <Icon name="plane" />}
    </span>
  );
}
