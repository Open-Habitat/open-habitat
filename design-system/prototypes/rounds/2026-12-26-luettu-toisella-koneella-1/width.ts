// Production CSS and components ask the window for its width. Here two
// windows stand side by side, so those queries are answered as a window of
// the pane's own width would answer them.
type Size = { width: number; height: number };
let size: Size | null = null;
const holds = (yes: boolean) => (yes ? "(min-width: 0px)" : "(min-width: 99999px)");
const answer = (q: string, w: Size) =>
  q.replace(/\(\s*(max|min)-(width|height)\s*:\s*([\d.]+)(px|rem)\s*\)/g, (_, side, dim: keyof Size, n, unit) => {
    const limit = Number(n) * (unit === "rem" ? 16 : 1);
    return holds(side === "max" ? w[dim] <= limit : w[dim] >= limit);
  }).replace(/\(\s*width\s*<=\s*([\d.]+)px\s*\)/g, (_, n) => holds(w.width <= Number(n)));
const real = window.matchMedia.bind(window);
window.matchMedia = (q: string) => real(size ? answer(q, size) : q);
const original = new Map<CSSMediaRule, string>();
export function pretend(next: Size) {
  if (size && next.width === size.width && next.height === size.height) return;
  size = next;
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSMediaRule) {
        if (!original.has(r)) original.set(r, r.media.mediaText);
        const text = answer(original.get(r)!, next);
        if (r.media.mediaText !== text) r.media.mediaText = text;
      }
      if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const s of Array.from(document.styleSheets)) walk(s.cssRules);
}
