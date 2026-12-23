import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** True once on the client, so a sheet can portal into document.body without a hydration mismatch. */
export function useClientReady(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
