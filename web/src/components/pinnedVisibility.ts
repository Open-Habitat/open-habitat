import { type Box, type Cut, type Size, visibleBox } from "./pinnedPlace";

/** The clips over the control: everything that scrolls it and the rail's
 * fixed quick buttons that lie over its edge row. */
function clipsFor(el: HTMLElement): Box[] | undefined {
  const clips: Box[] = [];
  let rail: HTMLElement | null = null;
  for (
    let p = el.parentElement;
    p && p !== document.body;
    p = p.parentElement
  ) {
    const style = getComputedStyle(p);
    if (style.display === "none" || style.visibility === "hidden") return;
    if (/(auto|scroll|hidden|clip)/.test(style.overflow)) {
      const q = p.getBoundingClientRect();
      clips.push({ x: q.left, y: q.top, w: q.width, h: q.height });
    }
    if (p.matches(".ah-rail-convs")) rail = p as HTMLElement;
  }
  // The fixed quick chips overlay the edge row; the mark stays under them,
  // never drawn across them. Keep only the part of the list they leave.
  const chips = rail
    ? [...rail.querySelectorAll<HTMLElement>(":scope > .ah-rail-beyond")]
    : [];
  if (rail) {
    const list = rail.getBoundingClientRect();
    for (const chip of chips) {
      const q = chip.getBoundingClientRect();
      if (q.width < 1 || q.height < 1) continue;
      if (chip.dataset.edge === "above")
        clips.push({
          x: list.left,
          y: q.bottom,
          w: list.width,
          h: Math.max(0, list.bottom - q.bottom),
        });
      else
        clips.push({
          x: list.left,
          y: list.top,
          w: list.width,
          h: Math.max(0, q.top - list.top),
        });
    }
  }
  return clips;
}

/** The visible part of a control and the view's bounds, or nothing when the
 * control is gone, hidden by an ancestor or less than half in sight. */
export function seenControl(
  el: HTMLElement,
): { t: Box; cut: Cut; bounds: Size } | undefined {
  if (!el.isConnected) return;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  const clips = clipsFor(el);
  if (!clips) return;
  const bounds = { w: window.innerWidth, h: window.innerHeight };
  const seen = visibleBox(
    { x: r.left, y: r.top, w: r.width, h: r.height },
    clips,
    bounds,
  );
  return seen ? { ...seen, bounds } : undefined;
}

/** A control a person can see now: connected, not hidden by inert/aria-hidden
 * or CSS, and at least half in sight within its clips. */
export function visibleControl(
  el: HTMLElement,
): { t: Box; cut: Cut; bounds: Size } | undefined {
  if (
    !el.isConnected ||
    el.closest('[inert], [aria-hidden="true"]') ||
    getComputedStyle(el).visibility !== "visible"
  )
    return;
  return seenControl(el);
}
