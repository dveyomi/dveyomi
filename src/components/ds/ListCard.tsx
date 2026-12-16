import type { ReactNode } from "react";

/**
 * DS3 list card: white, radius 20, 16 at the sides, the card shadow. The rows inside go edge to edge of
 * its padding and the last has no divider (R61). Named by its heading when it has one.
 */
export function ListCard({ labelledBy, children }: { labelledBy?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy} className="flex flex-col rounded-lg bg-card px-4 pb-1 shadow-card">
      {children}
    </section>
  );
}
