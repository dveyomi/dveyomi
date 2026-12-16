import type { ReactNode } from "react";

/**
 * DS3 list card: white, radius 20, 16 at the sides, the card shadow. The rows inside go edge to edge of
 * its padding and the last has no divider (R61). Named by its heading when it has one.
 * A card that starts with its heading (E1, E2) has no top padding, as the heading row has its own;
 * one that starts with a row (E7's form) has 4 above it as well as below (boards: 0 16 4 and 4 16).
 */
export function ListCard({
  labelledBy,
  startsWith = "heading",
  children,
}: {
  labelledBy?: string;
  startsWith?: "heading" | "row";
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={`flex flex-col rounded-lg bg-card px-4 shadow-card ${startsWith === "row" ? "py-1" : "pb-1"}`}
    >
      {children}
    </section>
  );
}
