import { useEffect, useRef, useState } from "react";

// One problem, one notice: while the connection to the server is degraded,
// the frame's connection banner is the only notice about it, and the
// conversation's notices that follow from it (state uncertain, history not
// read, event gap, send outcome) wait until it is over.
//
// A flaky network drops for a second or two and returns, many times in a
// row. Writes are blocked at once (that guard is not delayed here), but the
// banner waits out a short grace period so a brief drop shows nothing, and
// stays up through a short hold after the connection returns so a drop that
// follows soon after continues the same notice instead of starting a new
// one. An outage episode therefore ends only after the connection has been
// fine for the whole hold, and the grace is counted from the episode's
// start, so a link that is down most of the time still shows the notice.
export const connectionNoticeGrace = 2500;
export const connectionNoticeHold = 2000;

export function useConnectionNotice(degraded: boolean): {
  /** The connection banner is shown. */
  shown: boolean;
  /** A visible outage ended; announce recovery without a new banner. */
  recovered: boolean;
  /** An outage episode is open (degraded, or within the hold after it):
   * notices that follow from the outage stay quiet. */
  quiet: boolean;
} {
  const since = useRef<number | undefined>(undefined);
  const [episode, setEpisode] = useState(false);
  const [notice, setNotice] = useState<"hidden" | "shown" | "recovered">(
    "hidden",
  );
  useEffect(() => {
    if (degraded) {
      since.current ??= Date.now();
      setEpisode(true);
      const timer = window.setTimeout(
        () => setNotice("shown"),
        Math.max(0, since.current + connectionNoticeGrace - Date.now()),
      );
      return () => window.clearTimeout(timer);
    }
    if (since.current === undefined) return;
    const timer = window.setTimeout(() => {
      since.current = undefined;
      setEpisode(false);
      setNotice((current) => (current === "shown" ? "recovered" : current));
    }, connectionNoticeHold);
    return () => window.clearTimeout(timer);
  }, [degraded]);
  return {
    shown: notice === "shown",
    recovered: notice === "recovered",
    quiet: degraded || episode,
  };
}
