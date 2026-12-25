// A phone on a wide screen, without a frame. The production CSS and components
// ask the window for its width; for the phone picture those queries are
// answered as 390 × 844 would.
const PHONE = { width: 390, height: 844 };
let simulated = false;
const YES = "(min-width: 0px)";
const NO = "(min-width: 99999px)";
const answer = (q: string) =>
  q
    .replace(/\(\s*(max|min)-(width|height)\s*:\s*([\d.]+)(px|rem)\s*\)/g, (_, side, dim: "width" | "height", n, unit) => {
      const limit = Number(n) * (unit === "rem" ? 16 : 1);
      return (side === "max" ? PHONE[dim] <= limit : PHONE[dim] >= limit) ? YES : NO;
    })
    .replace(/\(\s*width\s*<=\s*([\d.]+)px\s*\)/g, (_, n) => (PHONE.width <= Number(n) ? YES : NO));
const realMatch = window.matchMedia.bind(window);
window.matchMedia = (q: string) => realMatch(simulated ? answer(q) : q);
const original = new Map<CSSMediaRule, string>();
export function simulate(on: boolean) {
  if (on === simulated) return;
  simulated = on;
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSMediaRule) {
        if (!original.has(r)) original.set(r, r.media.mediaText);
        const was = original.get(r)!;
        const next = on ? answer(was) : was;
        if (r.media.mediaText !== next) r.media.mediaText = next;
      }
      if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const s of Array.from(document.styleSheets)) walk(s.cssRules);
}
