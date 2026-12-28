"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";

const radii = { sm: "rounded-sm", md: "rounded-md", lg: "rounded-lg", field: "rounded-field", cell: "rounded-cell", pill: "rounded-pill" };

/** Inside a SkeletonForm: true while it waits (its shapes keep their room but don't show yet), then false. Null outside one. */
const Waiting = createContext<boolean | null>(null);

/** Whether this is drawn inside a SkeletonForm, where nothing can be tapped. */
export const useInSkeletonForm = () => useContext(Waiting) !== null;

type Props = {
  /** line: text (radius 6); circle: an icon circle; block: an amount, a bar, a calendar cell. */
  shape: "line" | "circle" | "block";
  /** A width class ("w-1/2", "w-16"); full width when left out. Circles take their size from `height`. */
  width?: string;
  /** A height (or size) class from the tokens: the exact shape it stands in for (R109). */
  height: string;
  /** For a block: the radius of what replaces it (a cell is 10, a bar is round). */
  radius?: keyof typeof radii;
};

/** DS3 Skeleton: a placeholder in Fill with a slow sweep (none with reduced motion). Use inside a `SkeletonGroup` or a `SkeletonForm`. */
export function Skeleton({ shape, width, height, radius }: Props) {
  const waiting = useContext(Waiting);
  const look =
    shape === "circle"
      ? `aspect-square shrink-0 rounded-pill ${height}`
      : `${width ?? "w-full"} ${height} ${shape === "line" ? "rounded-skeleton" : radii[radius ?? "sm"]}`;
  return <span aria-hidden="true" className={`block bg-card-raised skeleton-sweep ${waiting ? "invisible " : ""}${look}`} />;
}

type GroupProps = { label?: string; delayMs?: number; children: ReactNode };

/** False for the first `delayMs`, so a fast load never flashes. */
function useShown(delayMs: number): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), delayMs);
    return () => clearTimeout(t);
  }, [delayMs]);
  return shown;
}

/**
 * DS3 Skeleton group: what a screen shows while its data loads (R109–R111). Nothing for the first
 * `delayMs` (a fast load never flashes), then every shape at once. The shapes sit in one `aria-busy`
 * region; beside it, a live region mounted empty is filled with "Loading" at the same moment, so screen
 * readers hear it once. Titles, tabs, the nav and + stay real around it. A form uses `SkeletonForm`.
 */
export function SkeletonGroup({ label, delayMs = 300, children }: GroupProps) {
  const { m } = useI18n();
  const shown = useShown(delayMs);
  return (
    <div>
      {/* Mounted empty from the first render and outside the busy region, so "Loading" is announced when it arrives. */}
      <span role="status" className="sr-only">
        {shown ? (label ?? m.ds.loading) : null}
      </span>
      <div aria-busy="true">{shown ? children : null}</div>
    </div>
  );
}

/**
 * DS3 Skeleton form: a form while it loads (R111). Its labels, and whatever is already known, are real from the
 * first frame; only the shapes wait 300 ms, keeping their room so nothing moves. Nothing in it can be tapped or typed in.
 */
export function SkeletonForm({ children }: { children: ReactNode }) {
  const { m } = useI18n();
  const shown = useShown(300);
  return (
    <>
      <span role="status" className="sr-only">
        {shown ? m.ds.loading : null}
      </span>
      <div aria-busy="true" inert className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Greys out Save and the rest until it has loaded. No box of its own: a fieldset's doesn't stretch, so a button at the foot sat too high. */}
        <fieldset disabled className="contents">
          <Waiting value={!shown}>{children}</Waiting>
        </fieldset>
      </div>
    </>
  );
}
