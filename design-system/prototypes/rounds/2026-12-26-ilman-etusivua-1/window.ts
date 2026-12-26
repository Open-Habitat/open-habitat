// Production CSS and components ask the window for its size. Here the product is
// drawn in a window of a named size, or as a phone, inside one page, so the
// queries are answered as that window would. From 2026-12-26-tyotilat-reunassa-4.

export type Win = { width?: number; height: number; touch?: boolean } | null;
let win: Win = null;
const holds = (yes: boolean) => (yes ? "(min-width: 0px)" : "(min-width: 99999px)");
const answer = (q: string, w: NonNullable<Win>) =>
  q.replace(/\(\s*(max|min)-(width|height)\s*:\s*([\d.]+)(px|rem)\s*\)/g, (all, side, dim: "width" | "height", n, unit) => {
    const size = w[dim];
    if (size === undefined) return all;
    const limit = Number(n) * (unit === "rem" ? 16 : 1);
    return holds(side === "max" ? size <= limit : size >= limit);
  }).replace(/\((any-)?hover:\s*(hover|none)\)/g, (all, _, v) => (w.touch ? holds(v === "none") : all)).replace(/\((any-)?pointer:\s*(fine|coarse)\)/g, (all, _, v) => (w.touch ? holds(v === "coarse") : all)).replace(/\(\s*width\s*<=\s*([\d.]+)px\s*\)/g, (all, n) => (w.width === undefined ? all : holds(w.width <= Number(n))));
const realMatch = window.matchMedia.bind(window);
window.matchMedia = (q: string) => realMatch(win ? answer(q, win) : q);
const original = new Map<CSSMediaRule, string>();
export function pretend(next: Win) {
  if (JSON.stringify(next) === JSON.stringify(win)) return;
  win = next;
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSMediaRule) {
        if (!original.has(r)) original.set(r, r.media.mediaText);
        const was = original.get(r)!;
        const text = win ? answer(was, win) : was;
        if (r.media.mediaText !== text) r.media.mediaText = text;
      }
      if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const s of Array.from(document.styleSheets)) walk(s.cssRules);
}

