// Where a pinned explanation stands and the raised surface it draws around
// its control. Pure geometry: PinnedNote measures, this decides, tests
// repeat it.

export type Box = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };
export type Side = "below" | "above" | "right" | "left" | "inside";
export type Point = { x: number; y: number };
/** A thing the box should not cover; `weight` 1 for a control, 3 for what
 * the person is likely to press or write in next. */
export type Avoid = Box & { weight: number };
/** The sides on which the control goes on beyond what is visible. */
export type Cut = {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
};
/** How the control sits in the view; decides which sides are tried first. */
export type PlacementContext = {
  inComposer?: boolean;
  inList?: boolean;
  tall?: boolean;
};

/** The eight arrow directions from one point to another, clockwise from
 * right. Empty when the two coincide. */
const ARROWS = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"] as const;
export function arrowBetween(from: Point, to: Point): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return "";
  return ARROWS[(Math.round((Math.atan2(dy, dx) * 4) / Math.PI) + 8) % 8];
}

export type PlaceWord =
  | "upperLeft"
  | "upperCenter"
  | "upperRight"
  | "middleLeft"
  | "middleCenter"
  | "middleRight"
  | "lowerLeft"
  | "lowerCenter"
  | "lowerRight";

/** The third of the view a box sits in, as the reply says where it is. */
export function placeWord(box: Box, bounds: Size): PlaceWord {
  const x = box.x + box.w / 2;
  const y = box.y + box.h / 2;
  const row =
    y < bounds.h / 3 ? "upper" : y > (bounds.h * 2) / 3 ? "lower" : "middle";
  const col =
    x < bounds.w * 0.33 ? "Left" : x > bounds.w * 0.67 ? "Right" : "Center";
  return `${row}${col}` as PlaceWord;
}

export const MARGIN = 8;
/** The raised surface reaches this far around the control. */
export const RAISED_PAD = 6;
const R = 8;

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(v, Math.max(lo, hi)));
const upDown = (s: Side) => s === "below" || s === "above";

export const meets = (a: Box, b: Box, room = 0) =>
  a.x < right(b) + room &&
  right(a) > b.x - room &&
  a.y < bottom(b) + room &&
  bottom(a) > b.y - room;

/** The visible part of the control against every clip in its way, and which
 * sides were cut. Less than half in sight means it has gone. */
export function visibleBox(
  rect: Box,
  clips: readonly Box[],
  bounds: Size,
): { t: Box; cut: Cut } | undefined {
  const original = rect.w * rect.h;
  if (rect.w <= 0 || rect.h <= 0) return;
  let l = rect.x;
  let t = rect.y;
  let r = right(rect);
  let b = bottom(rect);
  for (const q of [...clips, { x: 0, y: 0, ...bounds }]) {
    l = Math.max(l, q.x);
    t = Math.max(t, q.y);
    r = Math.min(r, right(q));
    b = Math.min(b, bottom(q));
  }
  const w = r - l;
  const h = b - t;
  if (w < 1 || h < 1 || w * h < 0.5 * original) return;
  const cut: Cut = {};
  if (l > rect.x + 0.5) cut.left = true;
  if (t > rect.y + 0.5) cut.top = true;
  if (r < right(rect) - 0.5) cut.right = true;
  if (b < bottom(rect) - 0.5) cut.bottom = true;
  return { t: { x: l, y: t, w, h }, cut };
}

/** The sides to try, by where the control sits. Beside a list its rows stay
 * free; above the message field the field's row does. */
export function sidesFor(el: {
  inComposer?: boolean;
  inList?: boolean;
  tall?: boolean;
}): Side[] {
  if (el.inComposer) return ["above", "right", "left", "below"];
  if (el.inList) return ["right", "left", "below", "above"];
  if (el.tall) return ["left", "right", "below", "above"];
  return ["below", "above", "right", "left"];
}

/** The nearest pair of numbers from two ranges. */
function nearest(
  a0: number,
  a1: number,
  b0: number,
  b1: number,
): [number, number] {
  if (a1 < a0) a0 = a1 = (a0 + a1) / 2;
  const lo = Math.max(a0, b0);
  const hi = Math.min(a1, b1);
  if (lo <= hi) {
    const m = clamp((a0 + a1) / 2, lo, hi);
    return [m, m];
  }
  return a1 < b0 ? [a1, b0] : [a0, b1];
}

/** Where the raised surface joins the control and the box. */
export function joint(side: Side, t: Box, b: Box): { from: Point; to: Point } {
  const inset = (n: number) => Math.min(8, n / 2);
  if (upDown(side)) {
    const [a, c] = nearest(
      t.x + inset(t.w),
      right(t) - inset(t.w),
      b.x + 18,
      right(b) - 18,
    );
    return side === "below"
      ? { from: { x: a, y: bottom(t) }, to: { x: c, y: b.y } }
      : { from: { x: a, y: t.y }, to: { x: c, y: bottom(b) } };
  }
  if (side === "inside") {
    const x = b.x + b.w / 2;
    return { from: { x, y: t.y }, to: { x, y: b.y } };
  }
  const [a, c] = nearest(
    t.y + inset(t.h),
    bottom(t) - inset(t.h),
    b.y + 18,
    bottom(b) - 18,
  );
  return side === "right"
    ? { from: { x: right(t), y: a }, to: { x: b.x, y: c } }
    : { from: { x: t.x, y: a }, to: { x: right(b), y: c } };
}

export type Spot = { side: Side; x: number; y: number; covers: number };

/** A note outside a menu, level with the control inside it. A full-width
 * sheet has no such side; its caller can place the note above or below. */
export function besideRegion(
  t: Box,
  s: Size,
  bounds: Size,
  region: Box,
): Spot | undefined {
  if (s.h > bounds.h - 2 * MARGIN) return;
  const y = clamp(t.y + (t.h - s.h) / 2, MARGIN, bounds.h - MARGIN - s.h);
  const left = region.x - RAISED_PAD - s.w;
  const rightSide = right(region) + RAISED_PAD;
  if (rightSide + s.w <= bounds.w - MARGIN)
    return { side: "right", x: rightSide, y, covers: 0 };
  if (left >= MARGIN) return { side: "left", x: left, y, covers: 0 };
}

/** The first side in `order` where the box fits without covering a control;
 * when every side covers something, the one that covers least. Nothing when
 * the box fits nowhere: the caller makes it lower and asks again. */
export function settle({
  target: t,
  size: s,
  bounds,
  order,
  avoid,
}: {
  target: Box;
  size: Size;
  bounds: Size;
  order: Side[];
  avoid: Avoid[];
}): Spot | undefined {
  let best: (Spot & { cost: number }) | undefined;
  const own = {
    x: t.x - RAISED_PAD,
    y: t.y - RAISED_PAD,
    w: t.w + 2 * RAISED_PAD,
    h: t.h + 2 * RAISED_PAD,
  };
  const offer = (side: Side, x: number, y: number, extra: number) => {
    const b = { x, y, ...s };
    if (
      x < MARGIN ||
      y < MARGIN ||
      right(b) > bounds.w - MARGIN + 0.5 ||
      bottom(b) > bounds.h - MARGIN + 0.5
    )
      return;
    const covers = avoid.reduce((n, a) => n + (meets(b, a) ? a.weight : 0), 0);
    const cost = covers * 12 + extra;
    if (!best || cost < best.cost) best = { side, x, y, covers, cost };
  };
  const gap = RAISED_PAD;
  /** The raised surface must reach the control itself. */
  const touches = (side: Side, b: Box) => {
    if (meets(b, t, RAISED_PAD - 0.5)) return false;
    const { from, to } = joint(side, t, b);
    return Math.abs(upDown(side) ? from.x - to.x : from.y - to.y) <= 0;
  };
  order.forEach((side, i) => {
    const cx = t.x + t.w / 2;
    const cy = t.y + t.h / 2;
    if (upDown(side)) {
      const y = side === "below" ? bottom(t) + gap : t.y - gap - s.h;
      const near = RAISED_PAD;
      [t.x - near, cx - s.w / 2, right(t) + near - s.w].forEach((x0, a) => {
        const x = clamp(x0, MARGIN, bounds.w - MARGIN - s.w);
        if (touches(side, { x, y, ...s })) offer(side, x, y, i * 8 + a);
      });
    } else {
      const x = side === "right" ? right(t) + gap : t.x - gap - s.w;
      const near = cy - own.y;
      [cy - near, cy - s.h / 2, cy + near - s.h].forEach((y0, a) => {
        const y = clamp(y0, MARGIN, bounds.h - MARGIN - s.h);
        if (touches(side, { x, y, ...s })) offer(side, x, y, i * 8 + a);
      });
    }
  });
  if (best) return best;
  // A thing that fills the screen has no outside: the box stands on its
  // upper edge, where it covers the fewest of the thing's own controls.
  if (t.w > s.w + 24 && t.h > s.h + 60) {
    const y = Math.max(MARGIN, t.y);
    [right(t) - s.w - 20, t.x + (t.w - s.w) / 2, t.x + 20].forEach((x, a) => {
      offer("inside", clamp(x, MARGIN, bounds.w - MARGIN - s.w), y, a);
    });
    [0.25, 0.5].forEach((k, a) => {
      offer("inside", right(t) - s.w - 20, t.y + (t.h - s.h) * k, 4 + a);
    });
  }
  return best;
}

/** The most height a box of this width could have above or below a control. */
export function room(t: Box, bounds: Size) {
  return Math.max(
    bounds.h - MARGIN - bottom(t) - RAISED_PAD,
    t.y - RAISED_PAD - MARGIN,
  );
}

/* ---------- Drawing the raised surface ---------- */

const n = (v: number) => Math.round(v * 10) / 10;
/** A closed outline whose corners are rounded, also the inward ones. */
export function outline(
  points: Point[],
  radius: number | ((i: number) => number),
) {
  const at = typeof radius === "number" ? () => radius : radius;
  let pts = points.map((p, i) => ({ ...p, r: at(i) }));
  pts = pts.filter((p, i) => {
    const q = pts[(i + pts.length - 1) % pts.length];
    return Math.hypot(p.x - q.x, p.y - q.y) > 0.5;
  });
  pts = pts.filter((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    return (
      Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 0.5
    );
  });
  return `${pts
    .map((p, i) => {
      const a = pts[(i + pts.length - 1) % pts.length];
      const b = pts[(i + 1) % pts.length];
      const la = Math.hypot(a.x - p.x, a.y - p.y);
      const lb = Math.hypot(b.x - p.x, b.y - p.y);
      const r = Math.min(p.r, la / 2, lb / 2);
      const s = {
        x: p.x + ((a.x - p.x) / la) * r,
        y: p.y + ((a.y - p.y) / la) * r,
      };
      const e = {
        x: p.x + ((b.x - p.x) / lb) * r,
        y: p.y + ((b.y - p.y) / lb) * r,
      };
      return `${i ? "L" : "M"}${n(s.x)} ${n(s.y)}Q${n(p.x)} ${n(p.y)} ${n(e.x)} ${n(e.y)}`;
    })
    .join("")}Z`;
}
const corners = (b: Box): Point[] => [
  { x: b.x, y: b.y },
  { x: right(b), y: b.y },
  { x: right(b), y: bottom(b) },
  { x: b.x, y: bottom(b) },
];
export const grow = (b: Box, by: number, cut: Cut = {}): Box => {
  const l = cut.left ? 0 : by;
  const t = cut.top ? 0 : by;
  return {
    x: b.x - l,
    y: b.y - t,
    w: b.w + l + (cut.right ? 0 : by),
    h: b.h + t + (cut.bottom ? 0 : by),
  };
};

/** The raised surface: a band around the control and the box, as one shape,
 * with a hole through which the control is seen and pressed. */
export function surface(
  side: Side,
  t: Box,
  b: Box,
  cut: Cut,
  bounds: Size,
  detached = false,
): { d: string; extra: string } {
  if (side === "inside") {
    const inner = { x: t.x + 5, y: t.y + 5, w: t.w - 10, h: t.h - 10 };
    return {
      d: `${outline(corners(t), R)}${outline(corners(inner), 5)}`,
      extra: outline(corners(b), R),
    };
  }
  const g = grow(t, RAISED_PAD, cut);
  const x = Math.max(0, g.x);
  const y = Math.max(0, g.y);
  const g1 = {
    x: Math.min(right(g), bounds.w),
    y: Math.min(bottom(g), bounds.h),
  };
  const h = grow(t, 2, cut);
  const hx = cut.left ? h.x : Math.max(h.x, 3);
  const hy = cut.top ? h.y : Math.max(h.y, 3);
  const hole = outline(
    corners({
      x: hx,
      y: hy,
      w: (cut.right ? right(h) : Math.min(right(h), bounds.w - 3)) - hx,
      h: (cut.bottom ? bottom(h) : Math.min(bottom(h), bounds.h - 3)) - hy,
    }),
    6,
  );
  if (detached) {
    return {
      d: `${outline(corners({ x, y, w: g1.x - x, h: g1.y - y }), R)}${hole}`,
      extra: outline(corners(b), R),
    };
  }
  const X = right(b);
  const Y = bottom(b);
  const pts: Record<Exclude<Side, "inside">, [number, number][]> = {
    below: [
      [x, y],
      [g1.x, y],
      [g1.x, b.y],
      [X, b.y],
      [X, Y],
      [b.x, Y],
      [b.x, b.y],
      [x, b.y],
    ],
    above: [
      [b.x, b.y],
      [X, b.y],
      [X, Y],
      [g1.x, Y],
      [g1.x, g1.y],
      [x, g1.y],
      [x, Y],
      [b.x, Y],
    ],
    right: [
      [x, y],
      [b.x, y],
      [b.x, b.y],
      [X, b.y],
      [X, Y],
      [b.x, Y],
      [b.x, g1.y],
      [x, g1.y],
    ],
    left: [
      [b.x, b.y],
      [X, b.y],
      [X, y],
      [g1.x, y],
      [g1.x, g1.y],
      [X, g1.y],
      [X, Y],
      [b.x, Y],
    ],
  };
  return {
    d: `${outline(
      pts[side].map(([px, py]) => ({ x: px, y: py })),
      R,
    )}${hole}`,
    extra: "",
  };
}
