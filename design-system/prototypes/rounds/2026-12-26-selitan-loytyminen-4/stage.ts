import "../2026-12-25-selitan-loytyminen-2/stage";

// Round 2's stage draws the product inside <body>. This round also needs the
// desktop product in a view narrower than a desktop: the box keeps a
// desktop's width, production's width queries are answered as that width
// would, and the page scrolls sideways to it.

export type Sim = { width: number; touch?: boolean } | null;
let sim: Sim = null;
const YES = "(min-width: 0px)";
const NO = "(max-width: 0px)";
function answer(query: string, s: NonNullable<Sim>) {
  const w = s.width;
  const q = query
    .replace(/\((min|max)-width:\s*([\d.]+)px\)/g, (_, side, px) => ((side === "min" ? w >= +px : w <= +px) ? YES : NO))
    .replace(/\(width\s*(<=|>=|<|>)\s*([\d.]+)px\)/g, (_, op: string, px) => ((op === "<=" ? w <= +px : op === ">=" ? w >= +px : op === "<" ? w < +px : w > +px) ? YES : NO));
  return s.touch
    ? q.replace(/\((any-)?hover:\s*(none|hover)\)/g, (_, __, v) => (v === "none" ? YES : NO)).replace(/\((any-)?pointer:\s*(coarse|fine)\)/g, (_, __, v) => (v === "coarse" ? YES : NO))
    : q;
}
const before = window.matchMedia.bind(window);
window.matchMedia = (query: string) => before(sim ? answer(query, sim) : query);
const type = Object.getOwnPropertyDescriptor(PointerEvent.prototype, "pointerType");
Object.defineProperty(PointerEvent.prototype, "pointerType", {
  configurable: true,
  get(this: PointerEvent) {
    const t = type?.get?.call(this) as string;
    return sim?.touch && t === "mouse" ? "touch" : t;
  },
});
const originals = new Map<CSSMediaRule, string>();
function eachMedia(rules: CSSRuleList) {
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule && !originals.has(rule)) originals.set(rule, rule.media.mediaText);
    if ("cssRules" in rule) eachMedia((rule as CSSGroupingRule).cssRules);
  }
}
export function setSim(next: Sim) {
  sim = next;
  if (!originals.size) for (const sheet of document.styleSheets) eachMedia(sheet.cssRules);
  for (const [rule, text] of originals) {
    const now = sim ? answer(text, sim) : text;
    if (rule.media.mediaText !== now) rule.media.mediaText = now;
  }
}
export const isTouch = () => window.matchMedia("(hover: none)").matches;
export const isPhone = () => window.matchMedia("(max-width: 800px)").matches;
