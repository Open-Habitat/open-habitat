import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

// The prototype-only seam. The production page has no slot for the site
// text block, and production code is not edited during a round, so each
// direction finds its anchor in the rendered production DOM and portals its
// own React tree next to or into it. React keeps owning the production
// nodes; the slot is one foreign element that React leaves alone, and it is
// put back if the production subtree is re-created (a reload of the list).

export type Place = (anchor: Element, host: HTMLElement) => void;
export const after: Place = (a, h) => a.after(h);
export const append: Place = (a, h) => a.append(h);
export const before: Place = (a, h) => a.before(h);

export function Slot({
  find,
  place,
  className,
  tag = "div",
  children,
}: {
  /** The slot element; "li" when it joins a production list. */
  tag?: "div" | "li";
  /** Where the slot goes in the production DOM; null until it renders. */
  find: () => Element | null;
  place: Place;
  className: string;
  children: ReactNode;
}) {
  const [host] = useState(() => {
    const el = document.createElement(tag);
    el.className = `sr-slot ${className}`;
    el.dataset.prototypeSlot = "";
    return el;
  });
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const attach = () => {
      if (host.isConnected) return;
      const anchor = find();
      if (!anchor) return;
      place(anchor, host);
      setReady(true);
    };
    attach();
    const o = new MutationObserver(attach);
    o.observe(document.getElementById("root")!, { childList: true, subtree: true });
    return () => {
      o.disconnect();
      host.remove();
    };
  }, [find, place, host]);
  return ready ? createPortal(children, host) : null;
}
