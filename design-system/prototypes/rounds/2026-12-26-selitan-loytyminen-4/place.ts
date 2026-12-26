// Where a pinned explanation stands and what ties it to its control. Pure
// geometry: the component measures, this decides, the check script repeats.

export type Box = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };
export type Side = "below" | "above" | "right" | "left" | "inside";
export type Look = "line" | "beak" | "raised";
export type Point = { x: number; y: number };
/** A thing the box should not cover; `weight` 1 for a control, more for what
 * the person is likely to press or write in next. */
export type Avoid = Box & { weight: number };
/** The sides on which the control goes on beyond what is visible. */
export type Cut = { top?: boolean; right?: boolean; bottom?: boolean; left?: boolean };

export const MARGIN = 8;
/** How far from the control each look draws its mark. */
export const PAD: Record<Look, number> = { line: 4, beak: 1, raised: 6 };
const BEAK = 9;
const LINE = 12;
const R = 8;

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
export const meets = (a: Box, b: Box, room = 0) => a.x < right(b) + room && right(a) > b.x - room && a.y < bottom(b) + room && bottom(a) > b.y - room;
const upDown = (s: Side) => s === "below" || s === "above";

/** The nearest pair of numbers from two ranges. */
function nearest(a0: number, a1: number, b0: number, b1: number): [number, number] {
  if (a1 < a0) a0 = a1 = (a0 + a1) / 2;
  const lo = Math.max(a0, b0);
  const hi = Math.min(a1, b1);
  if (lo <= hi) { const m = clamp((a0 + a1) / 2, lo, hi); return [m, m]; }
  return a1 < b0 ? [a1, b0] : [a0, b1];
}
/** Where the tie leaves the control and where it meets the box. */
export function joint(side: Side, t: Box, b: Box): { from: Point; to: Point } {
  const inset = (n: number) => Math.min(8, n / 2);
  if (upDown(side)) {
    const [a, c] = nearest(t.x + inset(t.w), right(t) - inset(t.w), b.x + 18, right(b) - 18);
    return side === "below" ? { from: { x: a, y: bottom(t) }, to: { x: c, y: b.y } } : { from: { x: a, y: t.y }, to: { x: c, y: bottom(b) } };
  }
  if (side === "inside") {
    const x = b.x + b.w / 2;
    return { from: { x, y: t.y }, to: { x, y: b.y } };
  }
  const [a, c] = nearest(t.y + inset(t.h), bottom(t) - inset(t.h), b.y + 18, bottom(b) - 18);
  return side === "right" ? { from: { x: right(t), y: a }, to: { x: b.x, y: c } } : { from: { x: t.x, y: a }, to: { x: right(b), y: c } };
}

export type Spot = { side: Side; x: number; y: number; covers: number };
/** The first side in `order` where the box fits without covering a control;
 * when every side covers something, the one that covers least. Nothing when
 * the box fits nowhere: the caller makes it lower and asks again. */
export function settle({ target: t, size: s, bounds, order, avoid, look, bar }: { target: Box; size: Size; bounds: Size; order: Side[]; avoid: Avoid[]; look: Look; bar?: Box }): Spot | undefined {
  let best: (Spot & { cost: number }) | undefined;
  const own = { x: t.x - PAD[look], y: t.y - PAD[look], w: t.w + 2 * PAD[look], h: t.h + 2 * PAD[look] };
  const offer = (side: Side, x: number, y: number, extra: number) => {
    const b = { x, y, ...s };
    if (x < MARGIN || y < MARGIN || right(b) > bounds.w - MARGIN + 0.5 || bottom(b) > bounds.h - MARGIN + 0.5) return;
    const covers = avoid.reduce((n, a) => n + (meets(b, a) ? a.weight : 0), 0);
    const cost = covers * 6 + extra;
    if (!best || cost < best.cost) best = { side, x, y, covers, cost };
  };
  order.forEach((side, i) => {
    const first = look === "line" ? PAD.line + LINE : look === "beak" ? PAD.beak + BEAK : PAD.raised;
    const gaps = [first];
    // Only a line may cross a gap: past the bar the control sits in.
    if (look === "line" && bar) {
      const far = LINE + { below: bottom(bar) - bottom(t), above: t.y - bar.y, right: right(bar) - right(t), left: t.x - bar.x, inside: 0 }[side];
      if (far > first) gaps.unshift(far);
    }
    gaps.forEach((gap, g) => {
      const cx = t.x + t.w / 2;
      const cy = t.y + t.h / 2;
      if (upDown(side)) {
        const y = side === "below" ? bottom(t) + gap : t.y - gap - s.h;
        const near = look === "raised" ? PAD.raised : t.w > 60 ? 0 : 24;
        [t.x - near, cx - s.w / 2, right(t) + near - s.w].forEach((x0, a) => {
          const x = clamp(x0, MARGIN, bounds.w - MARGIN - s.w);
          if (touches(side, { x, y, ...s })) offer(side, x, y, i * 8 + g * 2 + a);
        });
      } else {
        const x = side === "right" ? right(t) + gap : t.x - gap - s.w;
        const near = look === "raised" ? cy - own.y : 20;
        [cy - near, cy - s.h / 2, cy + near - s.h].forEach((y0, a) => {
          const y = clamp(y0, MARGIN, bounds.h - MARGIN - s.h);
          if (touches(side, { x, y, ...s })) offer(side, x, y, i * 8 + g * 2 + a);
        });
      }
    });
  });
  /** A beak and a shared surface must reach the control itself. */
  function touches(side: Side, b: Box) {
    if (meets(b, t, look === "raised" ? PAD.raised - 0.5 : PAD[look])) return false;
    if (look === "line") return true;
    const { from, to } = joint(side, t, b);
    return Math.abs(upDown(side) ? from.x - to.x : from.y - to.y) <= (look === "beak" ? 10 : 0);
  }
  if (best) return best;
  // A thing that fills the screen has no outside: the box stands on it, at
  // its upper edge, where it covers the fewest of the thing's own controls.
  if (t.w > s.w + 24 && t.h > s.h + 60) {
    const y = t.y + (look === "beak" ? PAD.beak + BEAK : look === "raised" ? 0 : 14);
    [right(t) - s.w - 20, t.x + (t.w - s.w) / 2, t.x + 20].forEach((x, a) => offer("inside", clamp(x, MARGIN, bounds.w - MARGIN - s.w), Math.max(MARGIN, y), a));
    [0.25, 0.5].forEach((k, a) => offer("inside", right(t) - s.w - 20, t.y + (t.h - s.h) * k, 4 + a));
  }
  return best;
}

/** The most height a box of this width could have on any side it is asked for. */
export function room(t: Box, bounds: Size, look: Look) {
  const gap = look === "line" ? PAD.line + LINE : look === "beak" ? PAD.beak + BEAK : PAD.raised;
  return Math.max(bounds.h - MARGIN - bottom(t) - gap, t.y - gap - MARGIN);
}

/* ---------- Drawing ---------- */

const n = (v: number) => Math.round(v * 10) / 10;
/** A closed outline whose corners are rounded, also the inward ones. */
export function outline(points: Point[], radius: number | ((i: number) => number)) {
  const at = typeof radius === "number" ? () => radius : radius;
  let pts = points.map((p, i) => ({ ...p, r: at(i) }));
  pts = pts.filter((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 0.5; });
  pts = pts.filter((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 0.5;
  });
  return `${pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const la = Math.hypot(a.x - p.x, a.y - p.y);
    const lb = Math.hypot(b.x - p.x, b.y - p.y);
    const r = Math.min(p.r, la / 2, lb / 2);
    const s = { x: p.x + ((a.x - p.x) / la) * r, y: p.y + ((a.y - p.y) / la) * r };
    const e = { x: p.x + ((b.x - p.x) / lb) * r, y: p.y + ((b.y - p.y) / lb) * r };
    return `${i ? "L" : "M"}${n(s.x)} ${n(s.y)}Q${n(p.x)} ${n(p.y)} ${n(e.x)} ${n(e.y)}`;
  }).join("")}Z`;
}
const corners = (b: Box): Point[] => [{ x: b.x, y: b.y }, { x: right(b), y: b.y }, { x: right(b), y: bottom(b) }, { x: b.x, y: bottom(b) }];
export const grow = (b: Box, by: number, cut: Cut = {}): Box => {
  const l = cut.left ? 0 : by;
  const t = cut.top ? 0 : by;
  return { x: b.x - l, y: b.y - t, w: b.w + l + (cut.right ? 0 : by), h: b.h + t + (cut.bottom ? 0 : by) };
};

/** The frame around a control; open where the control goes on out of sight. */
export function frame(t: Box, cut: Cut, bounds: Size) {
  let b = grow(t, PAD.line, cut);
  // A thing as large as the screen is framed on its inside.
  const x = Math.max(1, b.x);
  const y = Math.max(1, b.y);
  b = { x, y, w: Math.min(right(b), bounds.w - 1) - x, h: Math.min(bottom(b), bounds.h - 1) - y };
  if (!cut.top && !cut.right && !cut.bottom && !cut.left) return outline(corners(b), R);
  const [tl, tr, br, bl] = corners(b);
  const sides: [Point, Point, boolean][] = [[tl, tr, !cut.top], [tr, br, !cut.right], [br, bl, !cut.bottom], [bl, tl, !cut.left]];
  return sides.map(([a, c, on]) => (on ? `M${n(a.x)} ${n(a.y)}L${n(c.x)} ${n(c.y)}` : "")).join("");
}

/** The line from the frame to the box. When something lies between them the
 * line goes below the row the control is in, never across its words. */
export function line(side: Side, t: Box, b: Box, lane?: number) {
  const { from, to } = joint(side, t, b);
  const p = PAD.line;
  if (side === "inside") return `M${n(to.x)} ${n(t.y)}V${n(to.y)}`;
  if (upDown(side)) return `M${n(from.x)} ${n(from.y + (side === "below" ? p : -p))}L${n(to.x)} ${n(to.y)}`;
  const start = from.x + (side === "right" ? p : -p);
  if (Math.abs(to.x - start) < 26 || lane === undefined) return `M${n(start)} ${n(from.y)}L${n(to.x)} ${n(to.y)}`;
  const y = clamp(lane, b.y + 10, bottom(b) - 10);
  return `M${n(t.x + t.w / 2)} ${n(bottom(t) + p)}V${n(y)}H${n(to.x)}`;
}

/** The box and its beak as one outline. */
export function bubble(side: Side, t: Box, b: Box) {
  const { from, to } = joint(side, t, b);
  const [tl, tr, br, bl] = corners(b);
  const p = PAD.beak;
  const w = 8;
  const beak: Record<Side, Point[]> = {
    below: [{ x: to.x - w, y: b.y }, { x: from.x, y: from.y + p }, { x: to.x + w, y: b.y }],
    inside: [{ x: to.x - w, y: b.y }, { x: from.x, y: from.y + p }, { x: to.x + w, y: b.y }],
    above: [{ x: to.x + w, y: bottom(b) }, { x: from.x, y: from.y - p }, { x: to.x - w, y: bottom(b) }],
    right: [{ x: b.x, y: to.y + w }, { x: from.x + p, y: from.y }, { x: b.x, y: to.y - w }],
    left: [{ x: right(b), y: to.y - w }, { x: from.x - p, y: from.y }, { x: right(b), y: to.y + w }],
  };
  const at = beak[side];
  const all = side === "below" || side === "inside" ? [tl, ...at, tr, br, bl] : side === "left" ? [tl, tr, ...at, br, bl] : side === "above" ? [tl, tr, br, ...at, bl] : [tl, tr, br, bl, ...at];
  return outline(all, (i) => (at.includes(all[i]) ? 1 : R));
}

/** The raised surface: a band around the control and the box, as one shape,
 * with a hole through which the control is seen and pressed. */
export function surface(side: Side, t: Box, b: Box, cut: Cut, bounds: Size) {
  if (side === "inside") {
    const inner = { x: t.x + 5, y: t.y + 5, w: t.w - 10, h: t.h - 10 };
    return { d: `${outline(corners(t), R)}${outline(corners(inner), 5)}`, extra: outline(corners(b), R) };
  }
  const g = grow(t, PAD.raised, cut);
  // The band stays on the screen beside a control at its edge.
  const x = Math.max(0, g.x);
  const y = Math.max(0, g.y);
  const g1 = { x: Math.min(right(g), bounds.w), y: Math.min(bottom(g), bounds.h) };
  // Beside the screen's edge the band is drawn on the control's own edge.
  const h = grow(t, 2, cut);
  const hx = cut.left ? h.x : Math.max(h.x, 3);
  const hy = cut.top ? h.y : Math.max(h.y, 3);
  const hole = outline(corners({ x: hx, y: hy, w: (cut.right ? right(h) : Math.min(right(h), bounds.w - 3)) - hx, h: (cut.bottom ? bottom(h) : Math.min(bottom(h), bounds.h - 3)) - hy }), 6);
  const X = right(b);
  const Y = bottom(b);
  const pts: Record<Exclude<Side, "inside">, [number, number][]> = {
    below: [[x, y], [g1.x, y], [g1.x, b.y], [X, b.y], [X, Y], [b.x, Y], [b.x, b.y], [x, b.y]],
    above: [[b.x, b.y], [X, b.y], [X, Y], [g1.x, Y], [g1.x, g1.y], [x, g1.y], [x, Y], [b.x, Y]],
    right: [[x, y], [b.x, y], [b.x, b.y], [X, b.y], [X, Y], [b.x, Y], [b.x, g1.y], [x, g1.y]],
    left: [[b.x, b.y], [X, b.y], [X, y], [g1.x, y], [g1.x, g1.y], [X, g1.y], [X, Y], [b.x, Y]],
  };
  return { d: `${outline(pts[side].map(([px, py]) => ({ x: px, y: py })), R)}${hole}`, extra: "" };
}
