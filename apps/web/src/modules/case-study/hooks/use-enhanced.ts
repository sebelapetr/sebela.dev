"use client";

import { useSyncExternalStore } from "react";

function subscribe(): () => void {
  return () => undefined;
}

/**
 * Whether the browser runs the block's script: false on the server and in the first paint after
 * it, true once hydrated. A block shows its interactive controls only when enhanced, so without
 * JavaScript it shows its whole content and no control that would do nothing.
 */
export function useEnhanced(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
