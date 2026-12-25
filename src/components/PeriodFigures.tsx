"use client";

import { useEffect, useState, type ReactNode } from "react";

/** As long as a skeleton waits before it shows (R110). */
const SKELETON_AFTER_MS = 300;

type Props = {
  loading: boolean;
  /** The shapes of what is coming (R109). */
  skeleton: ReactNode;
  layout?: string;
  children: ReactNode;
};

/**
 * Figures that belong to one period. While another period loads they fade at once and can't be tapped;
 * after 300 ms its placeholders take their place. They stay mounted, so nothing they remember is lost.
 */
export function PeriodFigures({ loading, skeleton, layout = "flex flex-col gap-4", children }: Props) {
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setWaited(true), SKELETON_AFTER_MS);
    return () => {
      clearTimeout(t);
      setWaited(false);
    };
  }, [loading]);
  const late = loading && waited;
  return (
    <div aria-busy={loading} className="w-full">
      {late ? skeleton : null}
      <div inert={loading} hidden={late} className={late ? undefined : `${layout} ${loading ? "opacity-45" : ""}`}>
        {children}
      </div>
    </div>
  );
}
