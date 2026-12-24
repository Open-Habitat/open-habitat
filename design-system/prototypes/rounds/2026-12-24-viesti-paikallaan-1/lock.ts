// Directions 2 and 3: the sent message keeps its height in the view. An empty
// element after the timeline fills whatever the answer has not yet filled, so
// the following view's end stays where it is while content grows inside it.
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";

export type LockMode = "reserve" | "page" | undefined;
/** Below the message: the work row (41) and a short answer. */
export const RESERVE = 150;

export function useMessageLock({ mode, feed, spacer, following, sent, tick }: {
  mode: LockMode;
  feed: RefObject<HTMLElement | null>;
  spacer: RefObject<HTMLElement | null>;
  following: RefObject<boolean>;
  /** Changes on every send. */
  sent: string | undefined;
  /** Changes on every rendered step. */
  tick: unknown;
}) {
  const wanted = useRef<number | undefined>(undefined);
  const known = useRef<string | undefined>(undefined);
  /** Where the thread ended in the view before the send. */
  const end = useRef(Number.POSITIVE_INFINITY);
  const apply = useCallback(() => {
    const view = feed.current;
    const gap = spacer.current;
    const rows = view?.querySelectorAll<HTMLElement>(".ah-feed > li");
    const own = view && [...view.querySelectorAll<HTMLElement>('.ah-feed > li[data-kind="user"]')].at(-1);
    if (!mode || !view || !gap || !rows?.length || !own) return;
    const box = view.getBoundingClientRect();
    const style = getComputedStyle(view);
    const top = () => own.getBoundingClientRect().top - view.getBoundingClientRect().top;
    const last = () => rows[rows.length - 1].getBoundingClientRect().bottom;
    const h = view.clientHeight;
    const pad = Number.parseFloat(style.paddingBottom);
    if (sent && known.current !== sent) {
      known.current = sent;
      if (mode === "reserve") wanted.current = h - pad - own.offsetHeight - RESERVE;
      else {
        const before = own.previousElementSibling;
        const here = before ? end.current + own.getBoundingClientRect().top - before.getBoundingClientRect().bottom : 0;
        // Room left on this page for a short answer: the message goes under the last answer and
        // nothing moves. Otherwise turn the page, a third down at most, so
        // the end of the previous answer stays readable above it.
        const above = own.getBoundingClientRect().top - rows[0].getBoundingClientRect().top + Number.parseFloat(style.paddingTop);
        wanted.current = here + own.offsetHeight + RESERVE <= h - pad ? here : Math.min(above, h * 0.33);
      }
    }
    if (wanted.current !== undefined) {
      const below = last() - own.getBoundingClientRect().top;
      gap.style.height = `${Math.max(0, h - pad - wanted.current - below)}px`;
      if (following.current) {
        if (view.scrollHeight - view.scrollTop - view.clientHeight >= 1) view.scrollTop = view.scrollHeight;
        // A full page follows its end as today; it never sinks back down.
        wanted.current = Math.min(wanted.current, top());
      }
    }
    end.current = last() - box.top;
  }, [mode, feed, spacer, following, sent]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: every rendered step is measured before it is painted.
  useLayoutEffect(apply, [apply, tick]);
  useEffect(() => {
    const view = feed.current;
    if (!view || !mode) return;
    const sizes = new ResizeObserver(apply);
    sizes.observe(view);
    const line = view.querySelector(".ah-timeline");
    if (line) sizes.observe(line);
    return () => sizes.disconnect();
  }, [apply, feed, mode]);
}
