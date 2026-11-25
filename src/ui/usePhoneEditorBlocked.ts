import { useEffect, useState } from "react";

import {
  PHONE_EDITOR_BLOCKED_MQ,
  readPhoneEditorBlocked,
} from "./phoneEditorBlocked.ts";

/** True when the primary pointer is coarse and cannot hover (typical phones). */
export function usePhoneEditorBlocked(): boolean {
  const [blocked, setBlocked] = useState(readPhoneEditorBlocked);

  useEffect(() => {
    /* MediaQueryList is a live object and an event target: the browser fires
     * "change" on it whenever the query result flips (for example when a mouse
     * is attached to a tablet), without any React re-render. */
    const mq = window.matchMedia(PHONE_EDITOR_BLOCKED_MQ);
    const sync = () => {
      setBlocked(mq.matches);
    };
    /* Usually a no-op (same value as the initial state). It only matters if
     * the query changed between the first render and this effect. */
    sync();
    mq.addEventListener("change", sync);
    /* Remove the listener so it cannot call setBlocked after unmount. */
    return () => {
      mq.removeEventListener("change", sync);
    };
  }, []);

  return blocked;
}
