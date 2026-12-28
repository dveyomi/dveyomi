"use client";

import { createContext, Fragment, use, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const MarkSaved = createContext<() => void>(() => {});

/** Call once a save has worked, before leaving the screen: the form inside FreshAfterSave opens empty next time. */
export const useMarkSaved = () => use(MarkSaved);

/**
 * Around a form that adds something and then leaves with `router.push`. Next keeps a visited screen alive
 * (cacheComponents), so it would reopen filled in with what was just saved, ready to be added again. Once marked
 * saved, it starts again as the screen goes; left without saving, it keeps what was typed.
 */
export function FreshAfterSave({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(0);
  const saved = useRef(false);
  // The cleanup runs when the screen is hidden, so nothing is seen to clear.
  useLayoutEffect(
    () => () => {
      if (!saved.current) return;
      saved.current = false;
      setVisit((v) => v + 1);
    },
    [],
  );
  const mark = useCallback(() => {
    saved.current = true;
  }, []);
  return (
    <MarkSaved value={mark}>
      <Fragment key={visit}>{children}</Fragment>
    </MarkSaved>
  );
}
