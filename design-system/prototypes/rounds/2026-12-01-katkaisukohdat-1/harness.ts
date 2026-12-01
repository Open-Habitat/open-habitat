// Fixed-size frames that answer production's viewport questions with their
// own size. build.mjs turned every size media query into a class
// (window.__BKQ lists them); here each frame's root gets the classes that
// hold at its width and height, and window.matchMedia, innerWidth and
// innerHeight answer for the frame that is rendering or was last touched.
// A frame on the proposal's side evaluates the queries the proposal moves
// with their new condition.

export type Viewport = {w: number; h: number; side: 'now' | 'next'};
type Query = {cls: string; query: string; tag?: string; to?: string | null};
declare global { interface Window { __BKQ: Query[] } }

/** JavaScript's own width questions that the proposal moves to the frame
 * boundary (usePhone in GitStatus.tsx, SharesPage, Terminal). */
const JS_MOVED: Record<string, string> = {
  '(max-width: 700px)': '(max-width: 800px)',
  '(max-width: 760px)': '(max-width: 800px)',
};

export function holds(query: string, w: number, h: number): boolean {
  return query.split(/\s+and\s+/).every((part) => {
    const a = /\((min|max)-(width|height)\s*:\s*([\d.]+)(px|rem|em)\)/.exec(part);
    if (a) {
      const v = Number(a[3]) * (a[4] === 'px' ? 1 : 16), d = a[2] === 'width' ? w : h;
      return a[1] === 'min' ? d >= v : d <= v;
    }
    const b = /\((width|height)\s*(<=|>=|<|>)\s*([\d.]+)(px|rem|em)\)/.exec(part);
    if (b) {
      const v = Number(b[3]) * (b[4] === 'px' ? 1 : 16), d = b[1] === 'width' ? w : h;
      return b[2] === '<=' ? d <= v : b[2] === '>=' ? d >= v : b[2] === '<' ? d < v : d > v;
    }
    throw new Error(`Unhandled size query: ${part}`);
  });
}

export function frameClasses(vp: Viewport): string[] {
  return window.__BKQ.filter((q) => {
    if (vp.side === 'next' && q.tag) return q.to ? holds(q.to, vp.w, vp.h) : false;
    return holds(q.query, vp.w, vp.h);
  }).map((q) => q.cls);
}

let current: Viewport | null = null;
export const setCurrent = (vp: Viewport | null) => { current = vp; };

const SIZE = /(?:min|max)-(?:width|height)|\(\s*(?:width|height)\s*[<>]/;
const realMatchMedia = window.matchMedia.bind(window);
window.matchMedia = (query: string) => {
  const vp = current;
  if (!vp || !SIZE.test(query)) return realMatchMedia(query);
  const asked = vp.side === 'next' ? (JS_MOVED[query.trim()] ?? query) : query;
  const matches = holds(asked.trim(), vp.w, vp.h);
  const noop = () => {};
  return {matches, media: query, onchange: null, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop, dispatchEvent: () => false} as unknown as MediaQueryList;
};
const realWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth')!;
const realHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')!;
export const realInnerWidth = () => realWidth.get!.call(window) as number;
Object.defineProperty(window, 'innerWidth', {configurable: true, get: () => current?.w ?? realWidth.get!.call(window)});
Object.defineProperty(window, 'innerHeight', {configurable: true, get: () => current?.h ?? realHeight.get!.call(window)});

// A pair is shown scaled when two frames do not fit side by side. Production
// measures itself with getBoundingClientRect (header shortening, the
// conversation frame's heights, popover placement) and uses the result as
// CSS pixels, so inside a scaled frame the rectangle is given back in the
// frame's own unscaled pixels.
const realRect = Element.prototype.getBoundingClientRect;
function unscale(el: Element, r: DOMRect): DOMRect {
  const frame = el.closest?.('.bk-frame') as HTMLElement | null;
  if (!frame || el === frame) return r;
  const s = Number(frame.dataset.scale || 1);
  if (s === 1) return r;
  const f = realRect.call(frame);
  return new DOMRect(f.left + (r.left - f.left) / s, f.top + (r.top - f.top) / s, r.width / s, r.height / s);
}
Element.prototype.getBoundingClientRect = function () { return unscale(this, realRect.call(this)); };
const realRangeRect = Range.prototype.getBoundingClientRect;
Range.prototype.getBoundingClientRect = function () {
  const r = realRangeRect.call(this), node = this.commonAncestorContainer;
  const el = node.nodeType === 1 ? (node as Element) : node.parentElement;
  return el ? unscale(el, r) : r;
};
const listOf = (el: Element, rects: DOMRectList): DOMRectList => {
  const frame = el.closest?.('.bk-frame') as HTMLElement | null;
  if (!frame || el === frame || Number(frame.dataset.scale || 1) === 1) return rects;
  const list = [...rects].map((r) => unscale(el, r));
  return Object.assign(list, {item: (i: number) => list[i] ?? null}) as unknown as DOMRectList;
};
const realRects = Element.prototype.getClientRects;
Element.prototype.getClientRects = function () { return listOf(this, realRects.call(this)); };
const realRangeRects = Range.prototype.getClientRects;
Range.prototype.getClientRects = function () {
  const node = this.commonAncestorContainer, el = node.nodeType === 1 ? (node as Element) : node.parentElement;
  return el ? listOf(el, realRangeRects.call(this)) : realRangeRects.call(this);
};
/** The frame's own rectangle on the page, unscaled origin. */
export const pageRect = (el: Element) => realRect.call(el);
