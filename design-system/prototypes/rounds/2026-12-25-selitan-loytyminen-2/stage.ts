// Where the product is drawn. The page's <body> is the product's window: a
// transformed box, so production's fixed layers, sheets and body portals stay
// inside it, and the review chrome (the lab bar, the picker, the notes) lives
// beside it as children of <html>. No frames are needed.
//
// The phone on a wide screen is the same box at 390 px: production's own
// media queries, in CSS and in matchMedia, are answered as a phone would, and
// a mouse press counts as a touch.

export const PHONE = 390;
let phone = false;

const YES = "(min-width: 0px)";
const NO = "(max-width: 0px)";
/** A media query as a 390 px touch screen answers it. */
export function asPhone(query: string) {
  return query
    .replace(/\((min|max)-width:\s*([\d.]+)px\)/g, (_, side, px) => ((side === "min" ? PHONE >= +px : PHONE <= +px) ? YES : NO))
    .replace(/\(width\s*(<=|>=|<|>)\s*([\d.]+)px\)/g, (_, op: string, px) => {
      const n = +px;
      const yes = op === "<=" ? PHONE <= n : op === ">=" ? PHONE >= n : op === "<" ? PHONE < n : PHONE > n;
      return yes ? YES : NO;
    })
    .replace(/\((any-)?hover:\s*(none|hover)\)/g, (_, __, v) => (v === "none" ? YES : NO))
    .replace(/\((any-)?pointer:\s*(coarse|fine)\)/g, (_, __, v) => (v === "coarse" ? YES : NO));
}

const realMedia = window.matchMedia.bind(window);
window.matchMedia = (query: string) => realMedia(phone ? asPhone(query) : query);

const realType = Object.getOwnPropertyDescriptor(PointerEvent.prototype, "pointerType");
Object.defineProperty(PointerEvent.prototype, "pointerType", {
  configurable: true,
  get(this: PointerEvent) {
    const type = realType?.get?.call(this) as string;
    return phone && type === "mouse" ? "touch" : type;
  },
});

// Production places its cards inside the window's height; here the window
// ends where the product's box ends.
const realHeight = Object.getOwnPropertyDescriptor(window, "innerHeight");
Object.defineProperty(window, "innerHeight", {
  configurable: true,
  get: () => {
    const box = document.body?.getBoundingClientRect();
    return box?.height ? Math.round(box.bottom) : (realHeight?.get?.call(window) as number);
  },
});

// The panel of times takes the window's right side. A card that production
// would put under it goes to the pointer's other side, as at a window's edge.
function besidePanel() {
  requestAnimationFrame(besidePanel);
  const card = document.querySelector<HTMLElement>(".ah-explain-card");
  if (!card || phone) return;
  const edge = document.body.getBoundingClientRect().right;
  const left = parseFloat(card.style.left) || 0;
  card.style.translate = left + card.offsetWidth > edge - 8 && edge < window.innerWidth ? `${-(card.offsetWidth + 36)}px` : "";
}
besidePanel();

const originals = new Map<CSSMediaRule, string>();
function eachMedia(rules: CSSRuleList) {
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule && !originals.has(rule)) originals.set(rule, rule.media.mediaText);
    if ("cssRules" in rule) eachMedia((rule as CSSGroupingRule).cssRules);
  }
}

export function setPhone(on: boolean) {
  phone = on;
  if (!originals.size) for (const sheet of document.styleSheets) eachMedia(sheet.cssRules);
  for (const [rule, text] of originals) {
    const next = on ? asPhone(text) : text;
    if (rule.media.mediaText !== next) rule.media.mediaText = next;
  }
  document.documentElement.toggleAttribute("data-sim-phone", on);
}
export const isTouch = () => window.matchMedia("(hover: none)").matches;
export const isPhone = () => window.matchMedia("(max-width: 800px)").matches;
